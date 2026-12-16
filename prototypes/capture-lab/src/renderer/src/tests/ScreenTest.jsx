import { useEffect, useRef, useState } from 'react'
import { Circle, MonitorPlay, Square } from 'lucide-react'
import { Button, Card, Notes, Progress } from '../components/ui.jsx'
import { SourcePicker } from '../components/SourcePicker.jsx'
import { TestPage } from './TestPage.jsx'
import { recordFor, stopStream } from '../lib/recorder.js'
import { describeMediaError } from '../lib/mediaErrors.js'
import { saveRecording } from '../lib/saveRecording.js'

const DURATION_MS = 10000

export function ScreenTest({ result, onResult, source, onSource, platform }) {
  const videoRef = useRef(null)
  const [stream, setStream] = useState(null)
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [playbackUrl, setPlaybackUrl] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => () => stopStream(stream), [stream])
  useEffect(() => () => playbackUrl && URL.revokeObjectURL(playbackUrl), [playbackUrl])
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream
  }, [stream])

  const startPreview = async () => {
    setError(null)
    try {
      const next = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false })
      setStream(next)
    } catch (err) {
      const message = describeMediaError(err, { device: 'screen', platform })
      setError(message)
      onResult({ status: 'fail', notes: [message], details: { error: err?.name } })
    }
  }

  const stopPreview = () => {
    stopStream(stream)
    setStream(null)
  }

  const record = async () => {
    setRecording(true)
    setError(null)
    try {
      const track = stream.getVideoTracks()[0]
      const settings = track.getSettings()
      const output = await recordFor(stream, DURATION_MS, { onTick: setElapsed })
      const saved = await saveRecording('screen', output.blob)
      setPlaybackUrl(URL.createObjectURL(output.blob))
      onResult({
        status: output.blob.size > 0 ? 'pass' : 'fail',
        notes: [`Saved ${saved.fileName} (${Math.round(saved.bytes / 1024)} KB).`, 'Play it back below and check that it is sharp and smooth.'],
        details: {
          sourceKind: source?.kind,
          width: settings.width,
          height: settings.height,
          frameRate: settings.frameRate,
          mimeType: output.mimeType,
          bytes: saved.bytes,
          elapsedMs: output.elapsedMs
        }
      })
    } catch (err) {
      setError(String(err?.message ?? err))
      onResult({ status: 'fail', notes: [String(err?.message ?? err)], details: {} })
    } finally {
      setRecording(false)
      setElapsed(0)
    }
  }

  return (
    <TestPage
      title="Screen capture"
      description="Checks that a display or a single window can be previewed and recorded for 10 seconds. Try one display and one window."
      status={result.status}
    >
      <Card title="1. Pick a source">
        <SourcePicker selected={source} onSelect={onSource} />
      </Card>
      <Card title="2. Preview and record">
        <div className="flex flex-col gap-4">
          <div className="flex gap-2.5">
            {!stream ? (
              <Button variant="primary" onClick={startPreview} disabled={!source}>
                <MonitorPlay size={16} aria-hidden="true" /> Start preview
              </Button>
            ) : (
              <>
                <Button variant="record" onClick={record} disabled={recording}>
                  <Circle size={12} fill="currentColor" aria-hidden="true" /> Record 10 seconds
                </Button>
                <Button onClick={stopPreview} disabled={recording}>
                  <Square size={14} aria-hidden="true" /> Stop preview
                </Button>
              </>
            )}
          </div>
          {!source && <p className="m-0 text-[13px] text-muted">Pick a source above first.</p>}
          {recording && <Progress value={elapsed} max={DURATION_MS} label="Recording progress" />}
          {error && <p className="m-0 text-[13px] text-danger">✕ {error}</p>}
          {stream && <video ref={videoRef} autoPlay muted className="max-h-[320px] w-full rounded-lg bg-app object-contain" />}
        </div>
      </Card>
      {(playbackUrl || result.notes.length > 0) && (
        <Card title="3. Result">
          <div className="flex flex-col gap-4">
            <Notes notes={result.notes} />
            {playbackUrl && <video src={playbackUrl} controls className="max-h-[320px] w-full rounded-lg bg-app" />}
          </div>
        </Card>
      )}
    </TestPage>
  )
}
