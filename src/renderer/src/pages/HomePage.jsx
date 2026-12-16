import { AppWindow, AudioLines, Camera, Circle, Crop, Image, Mic, Monitor, Video } from 'lucide-react'
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui.jsx'

const COMING_SOON = 'Arrives in a later development phase'

function CaptureButton({ icon: Icon, label }) {
  return (
    <button
      type="button"
      disabled
      title={COMING_SOON}
      className="flex h-[76px] flex-col items-center justify-center gap-2 rounded-[10px] border border-subtle bg-elevated text-[13px] font-medium text-primary disabled:cursor-not-allowed disabled:opacity-60"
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

export function HomePage({ onOpenSaveFolder }) {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Home" subtitle="Capture. Create. Communicate." />

      <div className="grid grid-cols-2 gap-5">
        <Card bodyClassName="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-accent/15 text-accent">
              <Image size={22} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="m-0 text-[17px] font-semibold">Screenshot</h2>
              <p className="m-0 mt-0.5 text-[13px] text-secondary">Capture, annotate, copy or save</p>
            </div>
            <Badge tone="neutral">Coming soon</Badge>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <CaptureButton icon={Monitor} label="Full screen" />
            <CaptureButton icon={AppWindow} label="Window" />
            <CaptureButton icon={Crop} label="Region" />
          </div>
        </Card>

        <Card bodyClassName="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-danger/15 text-danger">
              <Video size={22} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="m-0 text-[17px] font-semibold">Screen Recording</h2>
              <p className="m-0 mt-0.5 text-[13px] text-secondary">Display, window or region with audio and webcam</p>
            </div>
            <Badge tone="neutral">Coming soon</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <SourceChip icon={Mic}>Microphone: not set up</SourceChip>
            <SourceChip icon={AudioLines}>System audio: not set up</SourceChip>
            <SourceChip icon={Camera}>Webcam: off</SourceChip>
          </div>
          <div className="mt-auto flex gap-2.5">
            <Button variant="record" className="h-10 flex-1" disabled title={COMING_SOON}>
              <Circle size={10} fill="currentColor" aria-hidden="true" /> Record
            </Button>
            <Button className="h-10" disabled title={COMING_SOON}>
              Set up…
            </Button>
          </div>
        </Card>
      </div>

      <Card title="Recent" bodyClassName="">
        <EmptyState
          icon={Image}
          title="No captures yet"
          action={
            <Button variant="secondary" onClick={onOpenSaveFolder}>
              Open save folder
            </Button>
          }
        >
          Your screenshots and recordings will be listed here. Capture tools arrive in the next development phases.
        </EmptyState>
      </Card>
    </div>
  )
}
