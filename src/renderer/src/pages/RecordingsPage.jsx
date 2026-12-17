import { useEffect, useMemo, useState } from 'react'
import { AudioLines, Check, Download, FileImage, FolderOpen, FolderSearch, LifeBuoy, Pencil, Play, Search, Trash2, Video, X } from 'lucide-react'
import { formatBytes, formatDuration } from '@shared/recording.js'
import { EXPORT_PRESETS, exportBlocker } from '@shared/exportPresets.js'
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

const FORMAT_ICON = { gif: FileImage, m4a: AudioLines }

// Export menu: each preset, greyed out with the reason when it does not fit this file.
function ExportDialog({ item, support, onExport, onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Export ${item.name}`}
        className="w-full max-w-[460px] rounded-[14px] border border-subtle bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
          <h2 className="m-0 text-[15px] font-semibold">Export</h2>
          <Button variant="ghost" className="px-2.5" aria-label="Close" onClick={onClose}>
            <X size={16} aria-hidden="true" />
          </Button>
        </div>
        <p className="m-0 px-5 pt-4 text-[13px] text-secondary">
          A new file is saved next to “{item.name}”. The original stays as it is.
        </p>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-4">
          {EXPORT_PRESETS.map((preset) => {
            const blocked = !support?.mp4?.available
              ? 'Exports need FFmpeg, which this build does not include.'
              : exportBlocker(preset, { durationMs: item.durationMs ?? 0, hasAudio: item.hasAudio !== false, canGif: Boolean(support?.gif) })
            return (
              <li key={preset.id}>
                <button
                  type="button"
                  disabled={Boolean(blocked)}
                  onClick={() => onExport(preset.id)}
                  className="flex w-full flex-col items-start rounded-lg border border-subtle px-4 py-2.5 text-left hover:border-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-subtle"
                >
                  <span className="text-sm font-medium">{preset.label}</span>
                  <span className="text-[12px] text-secondary">{blocked ?? preset.detail}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

function RenameField({ item, onSave, onCancel }) {
  const base = item.name.replace(/\.[^.]+$/, '')
  const [value, setValue] = useState(base)
  return (
    <form
      className="flex min-w-0 items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(value)
      }}
    >
      <input
        aria-label="New name"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
        className="h-8 min-w-0 flex-1 rounded-md border border-accent bg-elevated px-2 text-[13px] text-primary outline-none"
      />
      <Button type="submit" variant="ghost" className="px-2" aria-label="Save name">
        <Check size={15} aria-hidden="true" />
      </Button>
      <Button variant="ghost" className="px-2" aria-label="Cancel rename" onClick={onCancel}>
        <X size={15} aria-hidden="true" />
      </Button>
    </form>
  )
}

function useExportProgress() {
  const [progress, setProgress] = useState(null) // { path, presetId, progress }
  useEffect(() => window.phcapture.recording.onExportProgress((next) => setProgress(next.progress === null ? null : next)), [])
  return progress
}

export function RecordingsPage({ saveFolder, onOpenSaveFolder, recording, onError }) {
  const api = window.phcapture.recording
  const busy = recording.state.state === 'finalizing'
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState(null)
  const [exportFor, setExportFor] = useState(null)
  const [notice, setNotice] = useState(null)
  const exportProgress = useExportProgress()

  const run = async (task) => {
    const result = await task()
    if (!result.ok) onError(result.error.message)
    await recording.refresh()
    return result
  }

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? recording.library.filter((item) => item.name.toLowerCase().includes(q)) : recording.library
  }, [recording.library, query])

  async function startExport(item, presetId) {
    setExportFor(null)
    setNotice(null)
    const result = await run(() => api.exportFile(item.path, presetId))
    if (result.ok) setNotice(`Exported “${result.data.name}”.`)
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
      {notice && (
        <p role="status" className="m-0 rounded-lg bg-success/10 px-4 py-3 text-[13px] text-success">
          ✓ {notice}
        </p>
      )}
      <Card bodyClassName="">
        {recording.library.length > 0 && (
          <div className="flex items-center gap-2 border-b border-subtle px-5 py-3">
            <Search size={15} aria-hidden="true" className="text-muted" />
            <input
              type="search"
              aria-label="Search recordings"
              placeholder="Search recordings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 flex-1 bg-transparent text-[13px] text-primary outline-none placeholder:text-muted"
            />
            <span className="text-[12px] text-muted">
              {items.length} of {recording.library.length}
            </span>
          </div>
        )}
        {recording.library.length === 0 ? (
          <EmptyState icon={Video} title="No recordings yet">
            Recordings you make are listed here with their duration, size and quick actions.
          </EmptyState>
        ) : items.length === 0 ? (
          <p className="m-0 px-5 py-8 text-center text-[13px] text-secondary">No recordings match “{query}”.</p>
        ) : (
          <ul aria-label="Recordings" className="m-0 list-none p-0">
            {items.map((item) => {
              const Icon = FORMAT_ICON[item.format] ?? Video
              const progress = exportProgress?.path === item.path ? exportProgress.progress : null
              return (
                <li
                  key={item.path}
                  className={`grid grid-cols-[40px_minmax(0,1fr)_70px_110px_80px_150px_auto] items-center gap-4 border-b border-subtle px-5 py-3 last:border-b-0 ${item.missing ? 'opacity-60' : ''}`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-elevated text-secondary">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-col">
                    {renaming === item.path ? (
                      <RenameField
                        item={item}
                        onCancel={() => setRenaming(null)}
                        onSave={async (name) => {
                          const result = await run(() => api.rename(item.path, name))
                          if (result.ok) setRenaming(null)
                        }}
                      />
                    ) : (
                      <span className="truncate font-medium" title={item.name}>
                        {item.name}
                      </span>
                    )}
                    {progress !== null && (
                      <span className="mt-1 flex items-center gap-2 text-[12px] text-secondary">
                        <span
                          className="h-1 w-32 overflow-hidden rounded-full bg-elevated"
                          role="progressbar"
                          aria-label={`Exporting ${item.name}`}
                          aria-valuenow={Math.round(progress * 100)}
                          aria-valuemin={0}
                          aria-valuemax={100}
                        >
                          <span className="block h-full bg-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
                        </span>
                        Exporting… {Math.round(progress * 100)}%
                      </span>
                    )}
                  </span>
                  <span className="text-[13px] text-secondary">{formatDuration(item.durationMs)}</span>
                  <span className="text-[13px] text-secondary">{item.width ? `${item.width} × ${item.height}` : ''}</span>
                  <span className="text-[13px] text-secondary">{formatBytes(item.bytes)}</span>
                  <span className="flex items-center gap-2 text-[13px] text-muted">
                    {item.missing ? (
                      <Badge tone="warning">Missing</Badge>
                    ) : (
                      <>
                        {formatDate(item.createdAt)} {item.format !== 'mp4' && <Badge>{item.format.toUpperCase()}</Badge>}
                      </>
                    )}
                  </span>
                  <span className="flex">
                    {item.missing ? (
                      <Button variant="ghost" className="px-2.5" onClick={() => run(() => api.forget(item.path))}>
                        Remove from list
                      </Button>
                    ) : (
                      <>
                        <Button variant="ghost" className="px-2.5" aria-label={`Open ${item.name}`} title="Open" onClick={() => run(() => api.openFile(item.path))}>
                          <Play size={16} aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" className="px-2.5" aria-label={`Show ${item.name} in folder`} title="Show in folder" onClick={() => run(() => api.showFile(item.path))}>
                          <FolderSearch size={16} aria-hidden="true" />
                        </Button>
                        <Button variant="ghost" className="px-2.5" aria-label={`Rename ${item.name}`} title="Rename" onClick={() => setRenaming(item.path)}>
                          <Pencil size={16} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          className="px-2.5"
                          aria-label={`Export ${item.name}`}
                          title="Export"
                          disabled={exportProgress !== null || (item.kind === 'export' && item.format !== 'mp4')}
                          onClick={() => setExportFor(item)}
                        >
                          <Download size={16} aria-hidden="true" />
                        </Button>
                        <Button
                          variant="ghost"
                          className="px-2.5"
                          aria-label={`Move ${item.name} to the bin`}
                          title="Move to the bin"
                          onClick={() => run(() => api.trash(item.path))}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </Button>
                      </>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Card>
      {exportFor && (
        <ExportDialog item={exportFor} support={recording.support} onClose={() => setExportFor(null)} onExport={(presetId) => startExport(exportFor, presetId)} />
      )}
    </div>
  )
}
