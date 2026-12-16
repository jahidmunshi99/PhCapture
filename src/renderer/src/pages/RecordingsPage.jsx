import { FolderOpen, FolderSearch, LifeBuoy, Play, Trash2, Video } from 'lucide-react'
import { formatBytes, formatDuration } from '@shared/recording.js'
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui.jsx'

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : ''
}

// Interrupted recordings found at launch (REC-10).
function RecoveryCard({ items, onRecover, onDiscard, busy }) {
  return (
    <Card title="Interrupted recordings" bodyClassName="divide-y divide-subtle">
      {items.map((item) => (
        <div key={item.id} className="flex items-center gap-4 px-5 py-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/15 text-warning">
            <LifeBuoy size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-medium">{item.source?.label ?? 'Recording'}</div>
            <div className="text-[13px] text-secondary">
              Started {formatDate(item.startedAt)} · {formatBytes(item.bytes)} recorded
            </div>
          </div>
          <Button variant="primary" disabled={busy} onClick={() => onRecover(item.id)}>
            Recover
          </Button>
          <Button variant="ghost" disabled={busy} aria-label="Discard interrupted recording" title="Discard" onClick={() => onDiscard(item.id)}>
            <Trash2 size={16} aria-hidden="true" />
          </Button>
        </div>
      ))}
    </Card>
  )
}

export function RecordingsPage({ saveFolder, onOpenSaveFolder, recording, onError }) {
  const api = window.phcapture.recording
  const busy = recording.state.state === 'finalizing'

  const run = async (task) => {
    const result = await task()
    if (!result.ok) onError(result.error.message)
    await recording.refresh()
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Recordings"
        subtitle={saveFolder ? `Saved in ${saveFolder}` : undefined}
        actions={
          <Button onClick={onOpenSaveFolder}>
            <FolderOpen size={14} aria-hidden="true" /> Open save folder
          </Button>
        }
      />
      {recording.recoverable.length > 0 && (
        <RecoveryCard
          items={recording.recoverable}
          busy={busy}
          onRecover={(id) => run(() => api.recover(id))}
          onDiscard={(id) => run(() => api.discardRecovered(id))}
        />
      )}
      <Card bodyClassName="">
        {recording.library.length === 0 ? (
          <EmptyState icon={Video} title="No recordings yet">
            Recordings you make are listed here with their duration, size and quick actions.
          </EmptyState>
        ) : (
          <ul aria-label="Recordings" className="m-0 list-none p-0">
            {recording.library.map((item) => (
              <li key={item.path} className="grid grid-cols-[40px_minmax(0,1fr)_70px_110px_80px_160px_auto] items-center gap-4 border-b border-subtle px-5 py-3 last:border-b-0">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-secondary">
                  <Video size={18} aria-hidden="true" />
                </span>
                <span className="truncate font-medium" title={item.name}>
                  {item.name}
                </span>
                <span className="text-[13px] text-secondary">{formatDuration(item.durationMs)}</span>
                <span className="text-[13px] text-secondary">{item.width ? `${item.width} × ${item.height}` : ''}</span>
                <span className="text-[13px] text-secondary">{formatBytes(item.bytes)}</span>
                <span className="flex items-center gap-2 text-[13px] text-muted">
                  {formatDate(item.createdAt)} {item.format === 'webm' && <Badge>WebM</Badge>}
                </span>
                <span className="flex">
                  <Button variant="ghost" className="px-2.5" aria-label={`Open ${item.name}`} title="Open" onClick={() => run(() => api.openFile(item.path))}>
                    <Play size={16} aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" className="px-2.5" aria-label={`Show ${item.name} in folder`} title="Show in folder" onClick={() => run(() => api.showFile(item.path))}>
                    <FolderSearch size={16} aria-hidden="true" />
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
