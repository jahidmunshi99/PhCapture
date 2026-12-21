import { AppWindow, Crop, Monitor, ScrollText } from 'lucide-react'
import { Badge, Button, Card, PageHeader } from '../components/ui.jsx'
import { RecordSetup } from '../components/RecordSetup.jsx'

export function CapturePage({ capture, settings, onUpdate, recording, saveFolder, onError }) {
  const modes = [
    { icon: Monitor, title: 'Full screen', text: 'Capture a whole display at its native resolution.', action: capture.fullScreen },
    { icon: AppWindow, title: 'Window', text: 'Capture one application window without cropping.', action: capture.windowCapture },
    { icon: Crop, title: 'Region', text: 'Drag to select an area, then adjust its edges.', action: capture.region },
    { icon: ScrollText, title: 'Scrolling capture', text: 'Capture long pages. Experimental, in a later release.', action: null }
  ]
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Capture" subtitle="PhCapture hides itself while it captures, so it is never in your screenshot or recording." />
      <Card title="Screen recording" bodyClassName="p-4">
        <RecordSetup settings={settings} onUpdate={onUpdate} recording={recording} saveFolder={saveFolder} onError={onError} />
      </Card>
      <Card title="Screenshot" bodyClassName="divide-y divide-subtle">
        {modes.map(({ icon: Icon, title, text, action }) => (
          <div key={title} className="flex items-center gap-4 px-4 py-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-elevated text-secondary">
              <Icon size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{title}</div>
              <div className="text-[13px] text-secondary">{text}</div>
            </div>
            {action ? (
              <Button onClick={action} disabled={capture.busy}>
                Capture
              </Button>
            ) : (
              <Badge>Later</Badge>
            )}
          </div>
        ))}
      </Card>
    </div>
  )
}
