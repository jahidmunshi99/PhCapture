import { AppWindow, Crop, Monitor, ScrollText } from 'lucide-react'
import { Badge, Button, Card, PageHeader } from '../components/ui.jsx'

export function CapturePage({ capture }) {
  const modes = [
    { icon: Monitor, title: 'Full screen', text: 'Capture a whole display at its native resolution.', action: capture.fullScreen },
    { icon: AppWindow, title: 'Window', text: 'Capture one application window without cropping.', action: capture.windowCapture },
    { icon: Crop, title: 'Region', text: 'Drag to select an area, then adjust its edges.', action: capture.region },
    { icon: ScrollText, title: 'Scrolling capture', text: 'Capture long pages. Experimental, in a later release.', action: null }
  ]
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Capture" subtitle="PhCapture hides itself while it takes the screenshot, then opens the editor." />
      <Card bodyClassName="divide-y divide-subtle">
        {modes.map(({ icon: Icon, title, text, action }) => (
          <div key={title} className="flex items-center gap-4 px-5 py-4">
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
