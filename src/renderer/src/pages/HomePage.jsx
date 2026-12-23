import { AppWindow, AudioLines, Camera, Circle, Crop, FolderOpen, Image, Mic, Monitor, PanelTopClose, PanelTopOpen, Video } from 'lucide-react'
import { Button, Card, EmptyState, PageHeader } from '../components/ui.jsx'
import { RecentList } from '../components/RecentList.jsx'

function CaptureButton({ icon: Icon, label, onClick, primary, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-[76px] flex-col items-center justify-center gap-2 rounded-[10px] border text-[13px] transition-colors duration-150 disabled:cursor-wait disabled:opacity-60 ${
        primary
          ? 'border-accent bg-accent font-semibold text-on-accent hover:bg-accent-hover'
          : 'border-subtle bg-elevated font-medium text-primary hover:border-accent'
      }`}
    >
      <Icon size={20} aria-hidden="true" />
      {label}
    </button>
  )
}

function SourceChip({ icon: Icon, children }) {
  return (
    <span className="inline-flex h-[30px] items-center gap-1.5 rounded-lg bg-elevated px-2.5 text-xs text-secondary">
      <Icon size={14} aria-hidden="true" />
      {children}
    </span>
  )
}

export function HomePage({ onOpenSaveFolder, capture, recent, settings, recording, onUpdate, onQuickRecord, onSetUpRecording }) {
  const systemAudio = recording.support?.systemAudio
  const micOn = Boolean(settings?.recordMicrophone)
  const systemOn = Boolean(settings?.recordSystemAudio && systemAudio?.available)
  const busy = !['idle', 'done', 'error'].includes(recording.state.state)
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Home"
        subtitle="Capture. Create. Communicate."
        actions={
          settings && (
            <Button onClick={() => onUpdate({ showToolbar: !settings.showToolbar })} title="A small bar that stays on top of every app">
              {settings.showToolbar ? <PanelTopClose size={14} aria-hidden="true" /> : <PanelTopOpen size={14} aria-hidden="true" />}
              {settings.showToolbar ? 'Hide capture bar' : 'Show capture bar'}
            </Button>
          )
        }
      />

      <div className="grid grid-cols-2 gap-4">
        <Card bodyClassName="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-accent/15 text-accent">
              <Image size={22} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="m-0 text-[17px] font-semibold">Screenshot</h2>
              <p className="m-0 mt-0.5 text-[13px] text-secondary">Capture, annotate, copy or save</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <CaptureButton icon={Monitor} label="Full screen" onClick={capture.fullScreen} disabled={capture.busy} />
            <CaptureButton icon={AppWindow} label="Window" onClick={capture.windowCapture} disabled={capture.busy} />
            <CaptureButton icon={Crop} label="Region" onClick={capture.region} disabled={capture.busy} primary />
          </div>
        </Card>

        <Card bodyClassName="flex flex-col gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-danger/15 text-danger">
              <Video size={22} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="m-0 text-[17px] font-semibold">Screen Recording</h2>
              <p className="m-0 mt-0.5 text-[13px] text-secondary">Display, window or region with audio, webcam and drawing</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <SourceChip icon={Mic}>Microphone: {micOn ? 'on' : 'off'}</SourceChip>
            <SourceChip icon={AudioLines}>System audio: {systemAudio && !systemAudio.available ? 'unavailable' : systemOn ? 'on' : 'off'}</SourceChip>
            <SourceChip icon={Camera}>Webcam: {settings?.webcamEnabled ? 'on' : 'off'}</SourceChip>
          </div>
          <div className="mt-auto flex gap-2.5">
            <Button variant="record" className="h-10 flex-1" onClick={onQuickRecord} disabled={busy} title="Record the full screen with your saved audio choices">
              <Circle size={10} fill="currentColor" aria-hidden="true" /> Record
            </Button>
            <Button className="h-10" onClick={onSetUpRecording}>
              Set up…
            </Button>
          </div>
        </Card>
      </div>

      <Card
        title="Recent"
        bodyClassName=""
        actions={
          recent.length > 0 && (
            <Button variant="ghost" onClick={onOpenSaveFolder}>
              <FolderOpen size={14} aria-hidden="true" /> Open folder
            </Button>
          )
        }
      >
        {recent.length > 0 ? (
          <RecentList items={recent.slice(0, 5)} />
        ) : (
          <EmptyState
            icon={Image}
            title="No captures yet"
            action={
              <Button variant="secondary" onClick={onOpenSaveFolder}>
                Open save folder
              </Button>
            }
          >
            Screenshots you save will be listed here. Choose Full screen, Window or Region above to take one.
          </EmptyState>
        )}
      </Card>
    </div>
  )
}
