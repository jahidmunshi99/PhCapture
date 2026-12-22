import { useEffect, useState } from 'react'
import { Camera, CameraOff, Circle, Mic, MicOff, Pause, Pencil, Play, Square, X } from 'lucide-react'
import { formatDuration } from '@shared/recording.js'
import { useRecordingClock } from '../lib/useRecordingClock.js'

function HudButton({ label, onClick, children, danger, pressed }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors duration-150 ${
        danger ? 'bg-record text-white hover:brightness-110' : 'text-primary hover:bg-elevated'
      }`}
      style={{ WebkitAppRegion: 'no-drag' }}
    >
      {children}
    </button>
  )
}

function LevelBar({ label, level, muted }) {
  // Peak level 0..1 on a perceptual (square-root) scale.
  const value = muted ? 0 : Math.min(100, Math.round(Math.sqrt(level ?? 0) * 100))
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      title={label}
      className="flex h-6 w-1.5 flex-col justify-end overflow-hidden rounded-full bg-elevated"
    >
      <div className={`w-full rounded-full ${value > 95 ? 'bg-danger' : 'bg-success'}`} style={{ height: `${value}%` }} />
    </div>
  )
}

// The small always-on-top recording bar (REC-05, REC-11, AUD-05) with audio
// meters, drawing and webcam toggles (Phase 4).
export function Hud({ api }) {
  const [state, setState] = useState(null)
  const [levels, setLevels] = useState({})
  useEffect(() => {
    // The bar may open after the state was sent, and 'ready' is sent only once, so ask for it too.
    let received = false
    const off = api.onState((next) => {
      received = true
      setState(next)
    })
    api.getState().then((result) => result.ok && !received && setState(result.data))
    return () => {
      received = true
      off()
    }
  }, [api])
  useEffect(() => api.onLevels?.(setLevels), [api])
  const elapsed = useRecordingClock(state)
  const send = (cmd) => api.command(cmd)

  if (!state || state.state === 'preparing') {
    return <div className="flex h-full items-center px-4 text-[13px] text-secondary">Preparing…</div>
  }

  const paused = state.state === 'paused'
  const ready = state.state === 'ready'
  const counting = state.state === 'countdown'
  if (ready || counting) {
    return (
      <div className="flex h-full items-center gap-2 px-3" style={{ WebkitAppRegion: 'drag' }}>
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-warning" />
        <div role={counting ? 'timer' : 'status'} className="text-[15px] font-semibold tabular-nums">
          {counting ? `Starting in ${state.countdown}` : 'Ready to record'}
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => send('start')}
            className="flex h-9 items-center gap-2 rounded-lg bg-record px-4 text-[13px] font-semibold text-white transition-colors duration-150 hover:brightness-110"
            style={{ WebkitAppRegion: 'no-drag' }}
          >
            <Circle size={10} fill="currentColor" aria-hidden="true" /> {counting ? 'Start now' : 'Start recording'}
          </button>
          <HudButton label="Cancel" onClick={() => send('cancel')}>
            <X size={16} aria-hidden="true" />
          </HudButton>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full items-center gap-2 px-3" style={{ WebkitAppRegion: 'drag' }}>
      <span
        aria-hidden="true"
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${paused ? 'bg-warning' : 'bg-danger'}`}
      />
      <div role="timer" aria-live="off" className="min-w-[92px] font-mono text-[15px] font-semibold tabular-nums">
        {formatDuration(elapsed)}
      </div>
      <span role="status" className={paused ? 'text-xs text-warning' : 'sr-only'}>
        {paused ? 'Paused' : 'Recording'}
      </span>
      {(state.hasMicrophone || state.hasSystemAudio) && (
        <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' }}>
          {state.hasMicrophone && <LevelBar label="Microphone level" level={levels.microphone} muted={state.micMuted} />}
          {state.hasSystemAudio && <LevelBar label="System audio level" level={levels.system} />}
        </div>
      )}
      <div className="ml-auto flex items-center gap-1">
        {state.canAnnotate && (
          <HudButton label={state.annotating ? 'Stop drawing' : 'Draw on screen'} pressed={Boolean(state.annotating)} onClick={() => send('annotate')}>
            <Pencil size={16} aria-hidden="true" className={state.annotating ? 'text-accent' : undefined} />
          </HudButton>
        )}
        {state.hasWebcam && (
          <HudButton label={state.webcamVisible ? 'Hide webcam' : 'Show webcam'} pressed={!state.webcamVisible} onClick={() => send(state.webcamVisible ? 'webcam-off' : 'webcam-on')}>
            {state.webcamVisible ? <Camera size={16} aria-hidden="true" /> : <CameraOff size={16} aria-hidden="true" className="text-warning" />}
          </HudButton>
        )}
        <HudButton label={paused ? 'Resume' : 'Pause'} onClick={() => send(paused ? 'resume' : 'pause')}>
          {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
        </HudButton>
        {state.hasMicrophone && (
          <HudButton label={state.micMuted ? 'Unmute microphone' : 'Mute microphone'} pressed={state.micMuted} onClick={() => send(state.micMuted ? 'unmute' : 'mute')}>
            {state.micMuted ? <MicOff size={16} aria-hidden="true" className="text-warning" /> : <Mic size={16} aria-hidden="true" />}
          </HudButton>
        )}
        <HudButton label="Stop and save" danger onClick={() => send('stop')}>
          <Square size={14} fill="currentColor" aria-hidden="true" />
        </HudButton>
      </div>
    </div>
  )
}
