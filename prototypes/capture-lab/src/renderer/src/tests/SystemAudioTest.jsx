import { useEffect, useRef, useState } from 'react'
import { AudioLines, Circle, Square } from 'lucide-react'
import { Button, Card, LevelMeter, Notes, Progress } from '../components/ui.jsx'
import { SourcePicker } from '../components/SourcePicker.jsx'
import { TestPage } from './TestPage.jsx'
import { recordFor, stopStream } from '../lib/recorder.js'
import { createLevelMeter, SOUND_DETECTED_PERCENT } from '../lib/audioLevel.js'
import { describeMediaError } from '../lib/mediaErrors.js'
import { saveRecording } from '../lib/saveRecording.js'

const DURATION_MS = 10000

const MAC_AUDIO_HINT =
  'On macOS 14.2 or later, allow "System Audio Recording" for PhCapture Capture Lab in System Settings › Privacy & Security, then quit and reopen the app.'

export function SystemAudioTest({ result, onResult, source, onSource, platform }) {
  const [stream, setStream] = useState(null)
  const [level, setLevel] = useState({ level: 0, peak: 0 })
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [playbackUrl, setPlaybackUrl] = useState(null)
  const [error, setError] = useState(null)
  const meterRef = useRef(null)
  const streamRef = useRef(null)
  streamRef.current = stream

  useEffect(
    () => () => {
      meterRef.current?.stop()
      stopStream(streamRef.current)
    },
    []
  )
  useEffect(() => () => playbackUrl && URL.revokeObjectURL(playbackUrl), [playbackUrl])

  const fail = (notes, details = {}) => {
    setError(notes[0])
    onResult({ status: 'fail', notes, details })
  }

  const start = async () => {
    setError(null)
    let next
    try {
      next = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        // Voice processing is meant for microphones and would damage music and video sound.
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
      })
    } catch (err) {
      fail([describeMediaError(err, { device: 'screen and system audio', platform })], { error: err?.name })
      return
    }
    const audioTracks = next.getAudioTracks()
    if (audioTracks.length === 0) {
      stopStream(next)
      fail(
        ['No system audio track was provided for this source.', platform === 'darwin' ? MAC_AUDIO_HINT : 'Try a display source instead of a window.'],
        { audioTracks: 0 }
      )
      return
    }
    if (audioTracks[0].readyState === 'ended') {
      stopStream(next)
      // Electron documents this exact symptom when macOS audio permission is missing.
      fail(['The system audio track started in the "ended" state, so no sound can arrive.', MAC_AUDIO_HINT], {
        audioTracks: audioTracks.length,
        readyState: 'ended'
      })
      return
    }
    const audioOnly = new MediaStream(audioTracks)
    meterRef.current = createLevelMeter(audioOnly, (l, p) => setLevel({ level: l, peak: p }))
    setStream(next)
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
      const audioTrack = stream.getAudioTracks()[0]
      const output = await recordFor(new MediaStream([audioTrack]), DURATION_MS, { kind: 'audio', onTick: setElapsed })
      const saved = await saveRecording('system-audio', output.blob)
      setPlaybackUrl(URL.createObjectURL(output.blob))
      const peak = meterRef.current?.getPeak() ?? 0
      const heard = peak >= SOUND_DETECTED_PERCENT
      onResult({
        status: heard ? 'pass' : 'warn',
        notes: [
          `Saved ${saved.fileName} (${Math.round(saved.bytes / 1024)} KB).`,
          heard
            ? 'Sound from your computer was detected.'
            : 'The audio track was silent. Make sure music or a video was playing, check the volume, and try again.',
          'Play it back and check that it contains the computer sound, not your microphone.'
        ],
        details: {
          label: audioTrack.label,
          settings: audioTrack.getSettings(),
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
      title="System audio"
      description="Checks that sound playing on this computer (music, a video, a call) can be recorded separately from the microphone. Start some music or a video before you begin."
      status={result.status}
    >
      <Card title="1. Pick a display">
        <SourcePicker selected={source?.kind === 'screen' ? source : null} onSelect={onSource} types={['screen']} />
      </Card>
      <Card title="2. Listen and record">
        <div className="flex flex-col gap-4">
          <div className="flex gap-2.5">
            {!stream ? (
              <Button variant="primary" onClick={start} disabled={source?.kind !== 'screen'}>
                <AudioLines size={16} aria-hidden="true" /> Start listening
              </Button>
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
          <LevelMeter level={level.level} peak={level.peak} label="System audio level" />
          {recording && <Progress value={elapsed} max={DURATION_MS} label="Recording progress" />}
          {error && <p className="m-0 text-[13px] text-danger">✕ {error}</p>}
        </div>
      </Card>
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
