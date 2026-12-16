import { cropForFrame } from '@shared/recording.js'
import { pickRecorderMimeType, RAW_AUDIO } from './mime.js'

// Hidden recorder window: captures the granted source, crops it for region
// recordings, mixes microphone and system audio into one track (one clock for
// audio and video), and streams MediaRecorder output to the main process.

const api = window.phcaptureRecorder
const CHUNK_MS = 1000

let config = null
let displayStream = null
let micStream = null
let audioContext = null
let micGain = null
let recorder = null
let cropTimer = 0
let pendingSends = Promise.resolve()
let outputSize = { width: 0, height: 0 }
let stopping = false

const status = (payload) => api.sendStatus(payload).catch(() => {})

function stopAll() {
  clearInterval(cropTimer)
  for (const stream of [displayStream, micStream]) stream?.getTracks().forEach((track) => track.stop())
  audioContext?.close().catch(() => {})
}

async function waitForVideo(video) {
  if (video.readyState >= 2 && video.videoWidth > 0) return
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The screen did not deliver any frames.')), 10000)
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

// Region recording: draw the chosen part of the display onto a canvas.
async function croppedTrack(track, fractions, fps) {
  const video = document.createElement('video')
  video.muted = true
  video.srcObject = new MediaStream([track])
  await video.play()
  await waitForVideo(video)
  // The canvas keeps the size of the first frame's crop. If the capture later
  // changes resolution, the same part of the screen is scaled into it.
  const crop = cropForFrame(fractions, video.videoWidth, video.videoHeight)
  const canvas = document.createElement('canvas')
  canvas.width = crop.width
  canvas.height = crop.height
  const ctx = canvas.getContext('2d', { alpha: false })
  let frameCrop = crop
  let frameSize = `${video.videoWidth}x${video.videoHeight}`
  const draw = () => {
    const size = `${video.videoWidth}x${video.videoHeight}`
    if (size !== frameSize && video.videoWidth > 0) {
      frameSize = size
      frameCrop = cropForFrame(fractions, video.videoWidth, video.videoHeight)
    }
    ctx.drawImage(video, frameCrop.x, frameCrop.y, frameCrop.width, frameCrop.height, 0, 0, crop.width, crop.height)
  }
  draw()
  // A timer, not requestAnimationFrame: this window is never shown, so it has no frames to paint.
  cropTimer = setInterval(draw, Math.round(1000 / fps))
  outputSize = { width: crop.width, height: crop.height }
  return canvas.captureStream(fps).getVideoTracks()[0]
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

  let videoTrack = sourceTrack
  if (config.crop) {
    videoTrack = await croppedTrack(sourceTrack, config.crop, config.fps)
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
    if (systemTrack) audioContext.createMediaStreamSource(new MediaStream([systemTrack])).connect(destination)
    if (micTrack) {
      micGain = audioContext.createGain()
      audioContext.createMediaStreamSource(new MediaStream([micTrack])).connect(micGain).connect(destination)
    }
    tracks.push(destination.stream.getAudioTracks()[0])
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
      const result = await api.sendChunk(new Uint8Array(await blob.arrayBuffer()))
      if (!result.ok) throw new Error(result.error.message)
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

  return { hasMicrophone: Boolean(micTrack), hasSystemAudio: Boolean(systemTrack), warnings, ...outputSize }
}

api.onCommand(({ command, value }) => {
  if (!recorder) return
  if (command === 'start' && recorder.state === 'inactive') recorder.start(CHUNK_MS)
  else if (command === 'pause' && recorder.state === 'recording') recorder.pause()
  else if (command === 'resume' && recorder.state === 'paused') recorder.resume()
  else if (command === 'mute' && micGain) {
    micGain.gain.value = value ? 0 : 1
    status({ type: 'muted', muted: Boolean(value) })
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
