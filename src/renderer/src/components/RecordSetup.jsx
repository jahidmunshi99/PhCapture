import { useEffect, useState } from 'react'
import { AppWindow, AudioLines, Circle, Crop, Mic, Monitor, Pencil } from 'lucide-react'
import { START_DELAY_OPTIONS } from '@shared/recording.js'
import { Button, SegmentedControl, Toggle } from './ui.jsx'
import { Picker } from './Picker.jsx'
import { useMicrophones } from '../lib/useRecording.js'
import { recordingRequest } from '../lib/recordingRequest.js'
import { WebcamSetup } from './WebcamSetup.jsx'

const SOURCES = [
  { value: 'display', label: 'Full screen', icon: Monitor },
  { value: 'window', label: 'Window', icon: AppWindow },
  { value: 'region', label: 'Region', icon: Crop }
]

function Section({ title, children }) {
  return (
    <div className="flex flex-col gap-3 border-b border-subtle py-4 first:pt-0 last:border-b-0 last:pb-0">
      <h3 className="m-0 text-[13px] font-semibold uppercase tracking-wide text-muted">{title}</h3>
      {children}
    </div>
  )
}

function LevelMeter({ level }) {
  // Peak level 0..1 shown on a perceptual (square-root) scale.
  const width = Math.min(100, Math.round(Math.sqrt(level) * 100))
  return (
    <div role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
      <div className={`h-full rounded-full ${level > 0.9 ? 'bg-danger' : 'bg-success'}`} style={{ width: `${width}%` }} />
    </div>
  )
}

// Recorder setup panel (07-UI-UX-SPECIFICATION.md): source, audio, quality, save location, Start.
export function RecordSetup({ settings, onUpdate, recording, saveFolder, onError }) {
  const [kind, setKind] = useState('display')
  const [displays, setDisplays] = useState([])
  const [displayId, setDisplayId] = useState(null)
  const [windowSource, setWindowSource] = useState(null)
  const [picker, setPicker] = useState(null)
  const [starting, setStarting] = useState(false)

  const micOn = Boolean(settings?.recordMicrophone)
  const systemAudio = recording.support?.systemAudio
  const busy = starting || (recording.state.state !== 'idle' && !['done', 'error'].includes(recording.state.state))
  // The level meter lets go of the microphone while a recording starts or runs,
  // so the recorder never competes with it for the device.
  const mics = useMicrophones(micOn && !busy, settings?.microphoneId)

  useEffect(() => {
    let active = true
    window.phcapture.capture.listDisplays().then((result) => {
      if (!active || !result.ok) return
      setDisplays(result.data)
      setDisplayId((current) => current ?? String(result.data.find((d) => d.primary)?.id ?? result.data[0]?.id ?? ''))
    })
    return () => {
      active = false
    }
  }, [])

  async function chooseWindow() {
    setPicker({ loading: true, items: [] })
    const result = await window.phcapture.capture.listWindows()
    setPicker({ loading: false, items: result.ok ? result.data : [], error: result.ok ? null : result.error.message })
  }

  async function start() {
    const source = kind === 'display' ? { kind, id: displayId } : kind === 'window' ? { kind, id: windowSource?.id } : { kind }
    if (kind === 'window' && !windowSource) return chooseWindow()
    setStarting(true)
    // Give the previews a moment to release the microphone and camera.
    if (micOn || settings.webcamEnabled) await new Promise((resolve) => setTimeout(resolve, 150))
    try {
      const result = await recording.start(recordingRequest(settings, source, recording.support))
      if (!result.ok) onError(result.error.message)
    } finally {
      setStarting(false)
    }
  }

  if (!settings) return null
  return (
    <div className="flex flex-col">
      <Section title="Capture source">
        <SegmentedControl label="What to record" value={kind} onChange={setKind} options={SOURCES.map(({ value, label }) => ({ value, label }))} />
        {kind === 'display' && displays.length > 1 && (
          <label className="flex items-center gap-3 text-[13px] text-secondary">
            Display
            <select
              value={displayId ?? ''}
              onChange={(e) => setDisplayId(e.target.value)}
              className="h-9 rounded-lg border border-subtle bg-elevated px-3 text-[13px] text-primary"
            >
              {displays.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {kind === 'window' && (
          <div className="flex items-center gap-3 text-[13px]">
            <span className="min-w-0 flex-1 truncate text-secondary">{windowSource ? windowSource.name : 'No window chosen yet.'}</span>
            <Button onClick={chooseWindow}>Choose window…</Button>
          </div>
        )}
        {kind === 'region' && <p className="m-0 text-[13px] text-secondary">After you press Record, drag over the screen to choose the area.</p>}
      </Section>

      <Section title="Audio">
        <div className="flex items-center gap-3">
          <Mic size={16} aria-hidden="true" className="text-secondary" />
          <span className="flex-1 text-sm font-medium">Microphone</span>
          <Toggle label="Record microphone" checked={micOn} onChange={(value) => onUpdate({ recordMicrophone: value })} />
        </div>
        {micOn && (
          <div className="ml-7 flex flex-col gap-2">
            {mics.error ? (
              <p className="m-0 text-[13px] text-warning">! {mics.error}</p>
            ) : (
              <>
                <select
                  aria-label="Microphone device"
                  value={mics.devices.some((d) => d.id === settings.microphoneId) ? settings.microphoneId : mics.devices[0]?.id ?? 'default'}
                  onChange={(e) => onUpdate({ microphoneId: e.target.value })}
                  className="h-9 rounded-lg border border-subtle bg-elevated px-3 text-[13px] text-primary"
                >
                  {mics.devices.length === 0 && <option value="default">Default microphone</option>}
                  {mics.devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <LevelMeter level={mics.level} />
              </>
            )}
          </div>
        )}
        <div className="flex items-center gap-3">
          <AudioLines size={16} aria-hidden="true" className="text-secondary" />
          <span className="flex-1 text-sm font-medium">System audio</span>
          <Toggle
            label="Record system audio"
            checked={Boolean(settings.recordSystemAudio && systemAudio?.available)}
            disabled={!systemAudio?.available}
            onChange={(value) => onUpdate({ recordSystemAudio: value })}
          />
        </div>
        {systemAudio && <p className={`m-0 ml-7 text-[13px] ${systemAudio.available ? 'text-secondary' : 'text-warning'}`}>{systemAudio.note}</p>}
      </Section>

      <Section title="Webcam">
        <WebcamSetup settings={settings} onUpdate={onUpdate} busy={busy} />
      </Section>

      <Section title="Drawing">
        <div className="flex items-center gap-3">
          <Pencil size={16} aria-hidden="true" className="text-secondary" />
          <span className="flex-1 text-sm font-medium">Draw on the screen while recording</span>
          <Toggle
            label="Allow drawing while recording"
            checked={Boolean(settings.recordAnnotations) && kind !== 'window'}
            disabled={kind === 'window'}
            onChange={(value) => onUpdate({ recordAnnotations: value })}
          />
        </div>
        <p className="m-0 ml-7 text-[13px] text-secondary">
          {kind === 'window'
            ? 'Drawing is available for full-screen and region recordings.'
            : 'Use the pencil in the recording bar to draw. Drawings are part of the video.'}
        </p>
      </Section>

      <Section title="Quality">
        <SegmentedControl
          label="Quality preset"
          value={settings.recordingPreset}
          onChange={(value) => onUpdate({ recordingPreset: value })}
          options={(recording.support?.presets ?? []).map((p) => ({ value: p.id, label: p.label }))}
        />
        <p className="m-0 text-[13px] text-secondary">
          {recording.support?.presets.find((p) => p.id === settings.recordingPreset)?.detail}
          {recording.support && (recording.support.mp4.available ? ' · MP4 (H.264 + AAC)' : ' · WebM (MP4 export needs FFmpeg, not included in this build yet)')}
        </p>
      </Section>

      <Section title="Start recording">
        <SegmentedControl
          label="Start recording"
          value={settings.recordStartDelay ?? 0}
          onChange={(value) => onUpdate({ recordStartDelay: value })}
          options={START_DELAY_OPTIONS}
        />
        <p className="m-0 text-[13px] text-secondary">
          {settings.recordStartDelay
            ? `Recording starts by itself ${settings.recordStartDelay} seconds after the recording bar appears.`
            : 'The recording bar appears first. Recording starts when you press Start recording on it.'}
        </p>
      </Section>

      <Section title="Save location">
        <p className="m-0 truncate text-[13px] text-secondary" title={saveFolder}>
          {saveFolder}
        </p>
      </Section>

      <div className="pt-5">
        <Button variant="record" className="h-10 w-full" onClick={start} disabled={busy}>
          <Circle size={10} fill="currentColor" aria-hidden="true" /> {starting ? 'Starting…' : 'Record'}
        </Button>
      </div>

      {picker && (
        <Picker
          title="Choose a window to record"
          items={picker.items}
          loading={picker.loading}
          error={picker.error}
          onPick={(item) => {
            setPicker(null)
            setWindowSource(item)
          }}
          onClose={() => setPicker(null)}
        />
      )}
    </div>
  )
}
