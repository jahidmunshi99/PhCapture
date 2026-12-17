import { useEffect, useRef, useState } from 'react'
import { Circle, Mic, Square } from 'lucide-react'
import { Button, Card, LevelMeter, Notes, Progress, Select } from '../components/ui.jsx'
import { TestPage } from './TestPage.jsx'
import { recordFor, stopStream } from '../lib/recorder.js'
import { createLevelMeter, SOUND_DETECTED_PERCENT } from '../lib/audioLevel.js'
import { describeMediaError, listDevices } from '../lib/mediaErrors.js'
import { saveRecording } from '../lib/saveRecording.js'

const DURATION_MS = 10000

export function MicrophoneTest({ result, onResult, platform }) {
  const [devices, setDevices] = useState([])
  const [deviceId, setDeviceId] = useState('')
  const [stream, setStream] = useState(null)
  const [level, setLevel] = useState({ level: 0, peak: 0 })
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [playbackUrl, setPlaybackUrl] = useState(null)
  const [error, setError] = useState(null)
  const meterRef = useRef(null)
  const streamRef = useRef(null)
  streamRef.current = stream

  // Release the microphone when leaving this page.
  useEffect(
    () => () => {
      meterRef.current?.stop()
      stopStream(streamRef.current)
    },
    []
  )
  useEffect(() => () => playbackUrl && URL.revokeObjectURL(playbackUrl), [playbackUrl])

  const loadDevices = async () => {
    setError(null)
    try {
      // Device names stay hidden until permission is granted once.
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true })
      stopStream(probe)
      const list = await listDevices('audioinput')
      setDevices(list)
      setDeviceId(list[0]?.value ?? '')
    } catch (err) {
      const message = describeMediaError(err, { device: 'microphone', platform })
      setError(message)
      onResult({ status: 'fail', notes: [message], details: { error: err?.name } })
    }
  }

  const start = async () => {
    setError(null)
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      })
      meterRef.current = createLevelMeter(next, (l, p) => setLevel({ level: l, peak: p }))
      setStream(next)
    } catch (err) {
      setError(describeMediaError(err, { device: 'microphone', platform }))
    }
  }

  const stop = () => {
    meterRef.current?.stop()
    meterRef.current = null
    stopStream(stream)
    setStream(null)
    setLevel({ level: 0, peak: 0 })
  }

  const record = async () => {
    setRecording(true)
    try {
      const peakBefore = meterRef.current?.getPeak() ?? 0
      const output = await recordFor(stream, DURATION_MS, { kind: 'audio', onTick: setElapsed })
      const saved = await saveRecording('microphone', output.blob)
      setPlaybackUrl(URL.createObjectURL(output.blob))
      const peak = meterRef.current?.getPeak() ?? peakBefore
      const heard = peak >= SOUND_DETECTED_PERCENT
      const settings = stream.getAudioTracks()[0]?.getSettings() ?? {}
      onResult({
        status: heard ? 'pass' : 'warn',
        notes: [
          `Saved ${saved.fileName} (${Math.round(saved.bytes / 1024)} KB).`,
          heard ? 'Your voice was detected.' : 'No clear sound was detected. Speak during the test and try again.',
          'Play it back and check that your voice is clear.'
        ],
        details: {
          device: devices.find((d) => d.value === deviceId)?.label,
          sampleRate: settings.sampleRate,
          channelCount: settings.channelCount,
          peakLevel: peak,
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

  return (
    <TestPage
      title="Microphone"
      description="Checks microphone selection, a live level meter and a 10-second recording. Speak normally while recording."
      status={result.status}
    >
      <Card title="1. Choose a microphone">
        <div className="flex flex-col gap-4">
          {devices.length === 0 ? (
            <Button variant="primary" onClick={loadDevices} className="self-start">
              <Mic size={16} aria-hidden="true" /> Allow and list microphones
            </Button>
          ) : (
            <Select label="Microphone" value={deviceId} onChange={setDeviceId} options={devices} disabled={Boolean(stream)} />
          )}
          {error && <p className="m-0 text-[13px] text-danger">✕ {error}</p>}
        </div>
      </Card>
      {devices.length > 0 && (
        <Card title="2. Listen and record">
          <div className="flex flex-col gap-4">
            <div className="flex gap-2.5">
              {!stream ? (
                <Button variant="primary" onClick={start}>Start listening</Button>
              ) : (
                <>
                  <Button variant="record" onClick={record} disabled={recording}>
                    <Circle size={12} fill="currentColor" aria-hidden="true" /> Record 10 seconds
                  </Button>
                  <Button onClick={stop} disabled={recording}>
                    <Square size={14} aria-hidden="true" /> Stop
                  </Button>
                </>
              )}
            </div>
            <LevelMeter level={level.level} peak={level.peak} label="Microphone level" />
            {recording && <Progress value={elapsed} max={DURATION_MS} label="Recording progress" />}
          </div>
        </Card>
      )}
      {(playbackUrl || result.notes.length > 0) && (
        <Card title="3. Result">
          <div className="flex flex-col gap-4">
            <Notes notes={result.notes} />
            {playbackUrl && <audio src={playbackUrl} controls className="w-full" />}
          </div>
        </Card>
      )}
    </TestPage>
  )
}
