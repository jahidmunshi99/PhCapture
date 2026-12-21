import { previewStyle } from '@shared/webcam.js'

// The camera preview shown on the screen while recording, so the user can see
// their own face. It is a small always-on-top window that the main process
// places exactly where the webcam is drawn in the recording, with the same
// shape, border and mirroring. The recording itself is composited by the
// recorder window; this window only shows the camera and is kept out of
// captures where the system allows it.

const api = window.phcaptureCamera
const frame = document.getElementById('frame')
const video = document.getElementById('video')

async function start() {
  const result = await api.getConfig()
  if (!result.ok) return
  const { deviceId, layout } = result.data
  const style = previewStyle(layout, window.innerWidth)
  Object.assign(frame.style, { borderRadius: style.borderRadius, border: style.border })
  video.style.transform = style.transform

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
  frame.classList.add('ready')
  window.addEventListener('beforeunload', () => stream.getTracks().forEach((track) => track.stop()))
}

// The preview is a convenience: if the camera cannot be opened here, the
// recording still has the webcam, so this fails quietly.
start().catch((error) => console.warn('[camera preview]', error?.name ?? error))
