import { cropForFrame } from '@shared/recording.js'
import { drawWebcam } from '@shared/webcam.js'
import { drawObject } from '../editor/render.js'
import { createCameraEffects, decodePicture, EffectsUnavailableError } from '../lib/cameraEffects.js'
import { pickRecorderMimeType, RAW_AUDIO } from './mime.js'

// Hidden recorder window. It captures the granted source and, when needed,
// composites one picture per frame on a canvas:
//   screen (cropped for a region) -> drawings (annotations) -> webcam overlay
// Microphone and system audio are mixed into one track (one clock for audio and
// video), and MediaRecorder output is streamed to the main process.

const api = window.phcaptureRecorder
const CHUNK_MS = 1000
const LEVEL_MS = 100

let config = null
let displayStream = null
let micStream = null
let cameraStream = null
let audioContext = null
let micGain = null
let recorder = null
let drawTimer = 0
let levelTimer = 0
let pendingSends = Promise.resolve()
let outputSize = { width: 0, height: 0 }
let stopping = false
let webcamVisible = true
let annotations = { objects: [], space: null }

const status = (payload) => api.sendStatus(payload).catch(() => {})

function stopAll() {
  clearInterval(drawTimer)
  clearInterval(levelTimer)
  for (const stream of [displayStream, micStream, cameraStream]) stream?.getTracks().forEach((track) => track.stop())
  audioContext?.close().catch(() => {})
}

async function playTrack(track, what) {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = new MediaStream([track])
  await video.play()
  if (video.readyState < 2 || video.videoWidth === 0) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`The ${what} did not deliver any frames.`)), 10000)
      video.addEventListener(
        'loadeddata',
        () => {
          clearTimeout(timer)
          resolve()
        },
        { once: true }
      )
    })
  }
  return video
}

// Draws annotation objects, which are in the overlay's coordinates (display
// points), onto the output: display points -> frame pixels -> cropped output.
function drawAnnotations(ctx, video, frameCrop, out) {
  const { objects, space } = annotations
  if (!space || objects.length === 0 || !video.videoWidth) return
  const sx = (video.videoWidth / space.width) * (out.width / frameCrop.width)
  const sy = (video.videoHeight / space.height) * (out.height / frameCrop.height)
  ctx.save()
  ctx.setTransform(sx, 0, 0, sy, -frameCrop.x * (out.width / frameCrop.width), -frameCrop.y * (out.height / frameCrop.height))
  for (const object of objects) drawObject(ctx, object)
  ctx.restore()
}

// Builds the composited video track. The output keeps the size of the first
// frame's crop; if the capture later changes resolution, the same part of the
// screen is scaled into it.
async function compositeTrack(sourceTrack, { crop: fractions, fps, camera }) {
  const video = await playTrack(sourceTrack, 'screen')
  const out = cropForFrame(fractions, video.videoWidth, video.videoHeight)
  const canvas = document.createElement('canvas')
  canvas.width = out.width
  canvas.height = out.height
  const ctx = canvas.getContext('2d', { alpha: false })
  let frameCrop = out
  let frameSize = `${video.videoWidth}x${video.videoHeight}`

  const draw = () => {
    const size = `${video.videoWidth}x${video.videoHeight}`
    if (size !== frameSize && video.videoWidth > 0) {
      frameSize = size
      frameCrop = cropForFrame(fractions, video.videoWidth, video.videoHeight)
    }
    ctx.drawImage(video, frameCrop.x, frameCrop.y, frameCrop.width, frameCrop.height, 0, 0, out.width, out.height)
    drawAnnotations(ctx, video, frameCrop, out)
    if (camera && webcamVisible && camera.video.videoWidth > 0) {
      // With a background effect the processed square is drawn; until the model is ready, the plain camera.
      const processed = camera.effects?.process(camera.video)
      if (processed) drawWebcam(ctx, processed, processed.width, processed.height, camera.layout, out.width, out.height)
      else drawWebcam(ctx, camera.video, camera.video.videoWidth, camera.video.videoHeight, camera.layout, out.width, out.height)
    }
  }
  draw()
  // A timer, not requestAnimationFrame: this window is never shown, so it has no frames to paint.
  drawTimer = setInterval(draw, Math.round(1000 / fps))
  outputSize = { width: out.width, height: out.height }
  return canvas.captureStream(fps).getVideoTracks()[0]
}

async function openCamera(webcam, warnings) {
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        ...(webcam.deviceId && webcam.deviceId !== 'default' ? { deviceId: { exact: webcam.deviceId } } : {}),
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30 }
      },
      audio: false
    })
    const track = cameraStream.getVideoTracks()[0]
    const video = await playTrack(track, 'webcam')
    track.addEventListener('ended', () => {
      if (stopping) return
      webcamVisible = false
      status({ type: 'warning', message: 'The webcam was disconnected. The recording continues without it.' })
    })
    const effects = await openEffects(webcam, warnings)
    return { video, layout: webcam.layout, effects }
  } catch (error) {
    // CAM-10: never fail silently; the recording goes on without the webcam.
    warnings.push(`The webcam could not be opened (${error?.name ?? 'error'}). Recording without it.`)
    cameraStream?.getTracks().forEach((t) => t.stop())
    cameraStream = null
    return null
  }
}

// Camera background (CAM-09). If the effect cannot start, the recording keeps
// the plain camera and says so; it never fails because of the background.
async function openEffects(webcam, warnings) {
  const background = webcam.background ?? 'none'
  if (background === 'none') return null
  const notice = 'The camera background effect could not start. The webcam is recorded without it.'
  try {
    const picture = background === 'custom' ? await decodePicture(webcam.picture) : null
    if (background === 'custom' && !picture) warnings.push('Your background picture could not be read. A built-in background is used instead.')
    const effects = createCameraEffects({
      background,
      image: picture,
      onError: () => status({ type: 'warning', message: notice })
    })
    await Promise.race([effects.ready, new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 15000))])
    return effects
  } catch (error) {
    warnings.push(error instanceof EffectsUnavailableError ? `${error.message} The webcam is recorded without it.` : notice)
    return null
  }
}

// Peak level 0..1 of an audio source, for the HUD meters.
function levelReader(context, stream) {
  const analyser = context.createAnalyser()
  analyser.fftSize = 512
  context.createMediaStreamSource(stream).connect(analyser)
  const data = new Float32Array(analyser.fftSize)
  return () => {
    analyser.getFloatTimeDomainData(data)
    let peak = 0
    for (const v of data) peak = Math.max(peak, Math.abs(v))
    return Math.min(1, peak)
  }
}

async function prepare() {
  const result = await api.getConfig()
  if (!result.ok) throw new Error(result.error.message)
  config = result.data
  const warnings = []

  // Ask for the native size; without it Chromium may scale the screen down (for example to 16:9).
  const size = config.frameSize ? { width: { ideal: config.frameSize.width }, height: { ideal: config.frameSize.height } } : {}
  displayStream = await navigator.mediaDevices.getDisplayMedia({
    video: { ...size, frameRate: { ideal: config.fps, max: config.fps } },
    audio: config.systemAudio ? { ...RAW_AUDIO } : false
  })
  const sourceTrack = displayStream.getVideoTracks()[0]
  if (!sourceTrack) throw new Error('The system did not provide a video track for this source.')
  sourceTrack.addEventListener('ended', () => {
    if (!stopping) status({ type: 'source-ended' })
  })

  const camera = config.webcam ? await openCamera(config.webcam, warnings) : null

  let videoTrack = sourceTrack
  if (config.crop || camera || config.annotations) {
    videoTrack = await compositeTrack(sourceTrack, { crop: config.crop, fps: config.fps, camera })
  } else {
    const settings = sourceTrack.getSettings()
    outputSize = { width: settings.width ?? 0, height: settings.height ?? 0 }
  }

  // System audio: on macOS a missing permission shows up as a track that is already ended.
  let systemTrack = displayStream.getAudioTracks()[0] ?? null
  if (config.systemAudio && (!systemTrack || systemTrack.readyState === 'ended')) {
    warnings.push(
      navigator.userAgent.includes('Mac')
        ? 'System audio is not being recorded. Allow System Audio Recording for PhCapture in System Settings › Privacy & Security.'
        : 'System audio is not being recorded because the system did not provide it.'
    )
    systemTrack = null
  }

  let micTrack = null
  if (config.microphone) {
    try {
      const deviceId = config.microphone.deviceId
      micStream = await navigator.mediaDevices.getUserMedia({
        audio: { ...RAW_AUDIO, ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}) },
        video: false
      })
      micTrack = micStream.getAudioTracks()[0] ?? null
      micTrack?.addEventListener('ended', () => {
        status({ type: 'warning', message: 'The microphone was disconnected. The recording continues without it.' })
      })
    } catch (error) {
      warnings.push(`The microphone could not be opened (${error.name}). Recording without it.`)
    }
  }

  const tracks = [videoTrack]
  if (systemTrack || micTrack) {
    // One mixed track keeps microphone and system audio on the same clock as the video.
    audioContext = new AudioContext({ sampleRate: 48000 })
    await audioContext.resume()
    const destination = audioContext.createMediaStreamDestination()
    const readers = {}
    if (systemTrack) {
      const stream = new MediaStream([systemTrack])
      audioContext.createMediaStreamSource(stream).connect(destination)
      readers.system = levelReader(audioContext, stream)
    }
    if (micTrack) {
      const stream = new MediaStream([micTrack])
      micGain = audioContext.createGain()
      audioContext.createMediaStreamSource(stream).connect(micGain).connect(destination)
      readers.microphone = levelReader(audioContext, stream)
    }
    tracks.push(destination.stream.getAudioTracks()[0])
    levelTimer = setInterval(() => {
      if (recorder?.state !== 'recording') return
      const levels = {}
      for (const [name, read] of Object.entries(readers)) levels[name] = read()
      // A muted microphone still shows its input, but the HUD greys it out.
      api.sendLevels(levels)
    }, LEVEL_MS)
  }

  const hasAudio = tracks.length > 1
  const mimeType = pickRecorderMimeType(hasAudio, (type) => MediaRecorder.isTypeSupported(type))
  recorder = new MediaRecorder(new MediaStream(tracks), {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: config.videoBitsPerSecond,
    ...(hasAudio ? { audioBitsPerSecond: 192000 } : {})
  })
  recorder.addEventListener('dataavailable', (event) => {
    if (!event.data || event.data.size === 0) return
    const blob = event.data
    // Sent strictly in order; the next chunk waits for the previous one.
    pendingSends = pendingSends.then(async () => {
      const sent = await api.sendChunk(new Uint8Array(await blob.arrayBuffer()))
      if (!sent.ok) throw new Error(sent.error.message)
    })
    pendingSends.catch((error) => status({ type: 'warning', message: `Recording data could not be saved: ${error.message}` }))
  })
  recorder.addEventListener('pause', () => status({ type: 'paused' }))
  recorder.addEventListener('resume', () => status({ type: 'resumed' }))
  recorder.addEventListener('start', () => status({ type: 'started' }))
  recorder.addEventListener('error', (event) => status({ type: 'error', message: event.error?.message ?? 'The recorder stopped unexpectedly.' }))
  recorder.addEventListener('stop', async () => {
    await pendingSends.catch(() => {})
    stopAll()
    status({ type: 'stopped', ...outputSize })
  })

  return {
    hasMicrophone: Boolean(micTrack),
    hasSystemAudio: Boolean(systemTrack),
    hasWebcam: Boolean(camera),
    warnings,
    ...outputSize
  }
}

api.onCommand(({ command, value }) => {
  if (command === 'annotations') {
    // Drawings arrive whole each time they change.
    if (value && Array.isArray(value.objects) && value.space) annotations = { objects: value.objects.slice(0, 2000), space: value.space }
    return
  }
  if (!recorder) return
  if (command === 'start' && recorder.state === 'inactive') recorder.start(CHUNK_MS)
  else if (command === 'pause' && recorder.state === 'recording') recorder.pause()
  else if (command === 'resume' && recorder.state === 'paused') recorder.resume()
  else if (command === 'mute' && micGain) {
    micGain.gain.value = value ? 0 : 1
    status({ type: 'muted', muted: Boolean(value) })
  } else if (command === 'webcam') {
    webcamVisible = Boolean(value) && Boolean(cameraStream?.getVideoTracks()[0]?.readyState === 'live')
    status({ type: 'webcam', visible: webcamVisible })
  } else if (command === 'stop') {
    stopping = true
    if (recorder.state === 'inactive') {
      stopAll()
      status({ type: 'stopped', ...outputSize })
    } else {
      recorder.stop()
    }
  }
})

prepare()
  .then((info) => status({ type: 'ready', ...info }))
  .catch((error) => {
    stopAll()
    const denied = error?.name === 'NotAllowedError'
    status({
      type: 'error',
      message: denied
        ? 'Screen recording was not allowed. On macOS, allow Screen Recording for PhCapture in System Settings › Privacy & Security, then reopen PhCapture.'
        : `The recording could not start: ${error?.message ?? error}`
    })
  })
