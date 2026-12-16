import { useEffect, useRef, useState } from 'react'
import { Camera, Circle, Square, ThumbsDown, ThumbsUp } from 'lucide-react'
import { Button, Card, Notes, Progress, Select } from '../components/ui.jsx'
import { SourcePicker } from '../components/SourcePicker.jsx'
import { TestPage } from './TestPage.jsx'
import { recordFor, stopStream } from '../lib/recorder.js'
import { CORNERS, computeOverlayRect, drawCircularOverlay } from '../lib/webcamOverlay.js'
import { describeMediaError, listDevices } from '../lib/mediaErrors.js'
import { saveRecording } from '../lib/saveRecording.js'

const DURATION_MS = 10000
const OUTPUT_WIDTH = 1920
const FPS = 30

function videoFor(stream) {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.srcObject = stream
  return video.play().then(() => video)
}

export function WebcamTest({ result, onResult, source, onSource, platform }) {
  const canvasRef = useRef(null)
  const sessionRef = useRef(null)
  const settingsRef = useRef({ corner: 'bottom-right', sizeRatio: 0.28 })
  const [cameras, setCameras] = useState([])
  const [cameraId, setCameraId] = useState('')
  const [corner, setCorner] = useState('bottom-right')
  const [sizeRatio, setSizeRatio] = useState(0.28)
  const [running, setRunning] = useState(false)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [playbackUrl, setPlaybackUrl] = useState(null)
  const [error, setError] = useState(null)

  settingsRef.current = { corner, sizeRatio }

  const stopSession = () => {
    const session = sessionRef.current
    if (!session) return
    clearInterval(session.timer)
    stopStream(session.screenStream)
    stopStream(session.cameraStream)
    sessionRef.current = null
  }

  useEffect(() => stopSession, [])
  useEffect(() => () => playbackUrl && URL.revokeObjectURL(playbackUrl), [playbackUrl])

  const loadCameras = async () => {
    setError(null)
    try {
      const probe = await navigator.mediaDevices.getUserMedia({ video: true })
      stopStream(probe)
      const list = await listDevices('videoinput')
      setCameras(list)
      setCameraId(list[0]?.value ?? '')
    } catch (err) {
      const message = describeMediaError(err, { device: 'camera', platform })
      setError(message)
      onResult({ status: 'fail', notes: [message], details: { error: err?.name } })
    }
  }

  const start = async () => {
    setError(null)
    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: FPS }, audio: false })
      const cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: cameraId ? { exact: cameraId } : undefined, width: 1280, height: 720 }
      })
      const [screenVideo, cameraVideo] = await Promise.all([videoFor(screenStream), videoFor(cameraStream)])
      const canvas = canvasRef.current
      const scale = Math.min(1, OUTPUT_WIDTH / screenVideo.videoWidth)
      canvas.width = Math.round(screenVideo.videoWidth * scale)
      canvas.height = Math.round(screenVideo.videoHeight * scale)
      const ctx = canvas.getContext('2d')

      // Drawn on a timer in the renderer. Good enough for the Lab; the real app
      // must composite outside the UI thread (see the feasibility report).
      const draw = () => {
        ctx.drawImage(screenVideo, 0, 0, canvas.width, canvas.height)
        const rect = computeOverlayRect(canvas.width, canvas.height, settingsRef.current)
        drawCircularOverlay(ctx, cameraVideo, rect)
      }
      draw()
      const timer = setInterval(draw, 1000 / FPS)
      sessionRef.current = { screenStream, cameraStream, timer, camera: cameraStream.getVideoTracks()[0].getSettings() }
      setRunning(true)
    } catch (err) {
      stopSession()
      setError(describeMediaError(err, { device: 'camera or screen', platform }))
    }
  }

  const stop = () => {
    stopSession()
    setRunning(false)
  }

  const record = async () => {
    setRecording(true)
    try {
      const canvasStream = canvasRef.current.captureStream(FPS)
      const output = await recordFor(canvasStream, DURATION_MS, { onTick: setElapsed })
      stopStream(canvasStream)
      const saved = await saveRecording('webcam', output.blob)
      setPlaybackUrl(URL.createObjectURL(output.blob))
      onResult({
        status: 'warn',
        notes: [
          `Saved ${saved.fileName} (${Math.round(saved.bytes / 1024)} KB).`,
          'Play it back and confirm the camera is a clean circle in the chosen corner, then answer below.'
        ],
        details: {
          output: { width: canvasRef.current.width, height: canvasRef.current.height, fps: FPS },
          camera: sessionRef.current?.camera,
          corner,
          sizeRatio,
          mimeType: output.mimeType,
          bytes: saved.bytes
        }
      })
    } catch (err) {
      onResult({ status: 'fail', notes: [String(err?.message ?? err)], details: {} })
    } finally {
      setRecording(false)
      setElapsed(0)
    }
  }

  const confirm = (looksRight) => {
    onResult({
      ...result,
      status: looksRight ? 'pass' : 'fail',
      notes: [...result.notes.filter((n) => !n.startsWith('Tester:')), looksRight ? 'Tester: the circle looks correct in the recording.' : 'Tester: the circle looks wrong in the recording.']
    })
  }

  return (
    <TestPage
      title="Webcam overlay"
      description="Puts your camera in a true circle on top of the screen and records the combined picture, to prove the circle ends up inside the video file."
      status={result.status}
    >
      <div className="grid grid-cols-2 gap-5">
        <Card title="1. Pick a display">
          <SourcePicker selected={source?.kind === 'screen' ? source : null} onSelect={onSource} types={['screen']} />
        </Card>
        <Card title="2. Camera and position">
          <div className="flex flex-col gap-4">
            {cameras.length === 0 ? (
              <Button variant="primary" onClick={loadCameras} className="self-start">
                <Camera size={16} aria-hidden="true" /> Allow and list cameras
              </Button>
            ) : (
              <Select label="Camera" value={cameraId} onChange={setCameraId} options={cameras} disabled={running} />
            )}
            <Select
              label="Corner"
              value={corner}
              onChange={setCorner}
              options={CORNERS.map((c) => ({ value: c, label: c.replace('-', ' ') }))}
            />
            <label className="flex flex-col gap-1.5 text-xs font-medium text-secondary">
              Size ({Math.round(sizeRatio * 100)}% of the height)
              <input
                type="range"
                min="0.1"
                max="0.5"
                step="0.01"
                value={sizeRatio}
                onChange={(event) => setSizeRatio(Number(event.target.value))}
                className="accent-accent"
              />
            </label>
            {error && <p className="m-0 text-[13px] text-danger">✕ {error}</p>}
          </div>
        </Card>
      </div>
      <Card title="3. Preview and record">
        <div className="flex flex-col gap-4">
          <div className="flex gap-2.5">
            {!running ? (
              <Button variant="primary" onClick={start} disabled={source?.kind !== 'screen' || cameras.length === 0}>
                Start preview
              </Button>
            ) : (
              <>
                <Button variant="record" onClick={record} disabled={recording}>
                  <Circle size={12} fill="currentColor" aria-hidden="true" /> Record 10 seconds
                </Button>
                <Button onClick={stop} disabled={recording}>
                  <Square size={14} aria-hidden="true" /> Stop preview
                </Button>
              </>
            )}
          </div>
          {recording && <Progress value={elapsed} max={DURATION_MS} label="Recording progress" />}
          <canvas ref={canvasRef} className={`max-h-[360px] w-full rounded-lg bg-app object-contain ${running ? '' : 'hidden'}`} />
        </div>
      </Card>
      {(playbackUrl || result.notes.length > 0) && (
        <Card title="4. Result">
          <div className="flex flex-col gap-4">
            <Notes notes={result.notes} />
            {playbackUrl && (
              <>
                <video src={playbackUrl} controls className="max-h-[360px] w-full rounded-lg bg-app" />
                <div className="flex gap-2.5">
                  <Button onClick={() => confirm(true)}>
                    <ThumbsUp size={14} aria-hidden="true" /> Circle looks right
                  </Button>
                  <Button onClick={() => confirm(false)}>
                    <ThumbsDown size={14} aria-hidden="true" /> Something looks wrong
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </TestPage>
  )
}
