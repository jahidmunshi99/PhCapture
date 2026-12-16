import { AppWindow, Crop, Monitor, ScrollText } from 'lucide-react'
import { Badge, Card, PageHeader } from '../components/ui.jsx'

const MODES = [
  { icon: Monitor, title: 'Full screen', text: 'Capture a whole display at its native resolution.', status: 'Planned' },
  { icon: AppWindow, title: 'Window', text: 'Capture one application window without cropping.', status: 'Planned' },
  { icon: Crop, title: 'Region', text: 'Drag to select an area and adjust its edges.', status: 'Planned' },
  { icon: ScrollText, title: 'Scrolling capture', text: 'Capture long pages. Experimental, later release.', status: 'Later' }
]

export function CapturePage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Capture" subtitle="Screenshot modes and their status. None are available yet." />
      <Card bodyClassName="divide-y divide-subtle">
        {MODES.map(({ icon: Icon, title, text, status }) => (
          <div key={title} className="flex items-center gap-4 px-5 py-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-elevated text-secondary">
              <Icon size={20} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">{title}</div>
              <div className="text-[13px] text-secondary">{text}</div>
            </div>
            <Badge>{status}</Badge>
          </div>
        ))}
      </Card>
    </div>
  )
}
