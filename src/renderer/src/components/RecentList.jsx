import { FolderSearch, Image, Video } from 'lucide-react'
import { formatDuration } from '@shared/recording.js'
import { Button } from './ui.jsx'

function formatBytes(bytes) {
  if (!bytes) return ''
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(iso) {
  const date = new Date(iso)
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function RecentList({ items }) {
  return (
    <ul className="m-0 list-none p-0">
      {items.map((item) => (
        <li key={item.path} className="grid grid-cols-[40px_minmax(0,1fr)_120px_80px_160px_auto] items-center gap-4 border-b border-subtle px-4 py-3 last:border-b-0">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-secondary">
            {item.kind === 'recording' ? <Video size={18} aria-hidden="true" /> : <Image size={18} aria-hidden="true" />}
          </span>
          <span className="truncate font-medium" title={item.name}>
            {item.name}
          </span>
          <span className="text-[13px] text-secondary">
            {item.kind === 'recording' ? formatDuration(item.durationMs) : item.width && `${item.width} × ${item.height}`}
          </span>
          <span className="text-[13px] text-secondary">{formatBytes(item.bytes)}</span>
          <span className="text-[13px] text-muted">{formatDate(item.createdAt)}</span>
          <Button variant="ghost" className="px-2.5" aria-label={`Show ${item.name} in folder`} title="Show in folder" onClick={() => window.phcapture.recent.showInFolder(item.path)}>
            <FolderSearch size={16} aria-hidden="true" />
          </Button>
        </li>
      ))}
    </ul>
  )
}
