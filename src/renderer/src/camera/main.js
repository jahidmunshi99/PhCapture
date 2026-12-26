import { drawPreview } from '@shared/webcam.js'

// The camera preview shown on the screen while recording, so the user can see
// their own face. It is a small always-on-top window that the main process
// places exactly where the webcam is drawn in the recording, with the same
// shape, border and mirroring. The recording itself is composited by the
// recorder window; this window only shows the camera and is kept out of
// captures where the system allows it.
//
// The camera is painted on a transparent canvas, cut to its shape, and the
// <video> element itself is never in the page. Windows may hand a visible
// <video> to a separate hardware layer that ignores rounded CSS corners, which
// shows the camera outside the circle. Outside the shape this canvas is empty.

const api = window.phcaptureCamera
const canvas = document.getElementById('camera')
const ctx = canvas.getContext('2d')
const video = document.createElement('video')
video.muted = true
video.playsInline = true

async function start() {
  const result = await api.getConfig()
  if (!result.ok) return
  const { deviceId, layout } = result.data

  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      ...(deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : {}),
      width: { ideal: 1280 },
      height: { ideal: 720 },
      frameRate: { ideal: 30 }
    },
    audio: false
  })
  video.srcObject = stream
  await video.play()
  let drawnTime = -1
  const draw = () => {
    requestAnimationFrame(draw)
    // Device pixels, so the edge stays sharp on scaled displays.
    const size = Math.round(window.innerWidth * window.devicePixelRatio)
    if (video.currentTime === drawnTime && canvas.width === size) return
    drawnTime = video.currentTime
    if (canvas.width !== size) canvas.width = canvas.height = size
    drawPreview(ctx, video, video.videoWidth, video.videoHeight, layout, size)
  }
  draw()
  canvas.classList.add('ready')
  window.addEventListener('beforeunload', () => stream.getTracks().forEach((track) => track.stop()))
}

// The preview is a convenience: if the camera cannot be opened here, the
// recording still has the webcam, so this fails quietly.
start().catch((error) => console.warn('[camera preview]', error?.name ?? error))
