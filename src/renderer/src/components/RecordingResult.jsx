import { useEffect, useRef } from 'react'
import { CheckCircle2, FolderSearch, Play, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { formatBytes, formatDuration } from '@shared/recording.js'
import { Button } from './ui.jsx'

// Finalizing progress, then the completion summary (07-UI-UX-SPECIFICATION.md, Recording completion).
export function RecordingResult({ state, onDismiss, onRecordAgain }) {
  const closeRef = useRef(null)
  const phase = state.state
  useEffect(() => {
    closeRef.current?.focus()
  }, [phase])
  if (!['finalizing', 'done', 'error'].includes(phase)) return null

  const result = state.result
  const api = window.phcapture.recording

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-8">
      <div role="dialog" aria-modal="true" aria-label={phase === 'finalizing' ? 'Saving recording' : phase === 'done' ? 'Recording saved' : 'Recording problem'} className="w-full max-w-[520px] rounded-[14px] border border-subtle bg-surface shadow-2xl">
        {phase === 'finalizing' && (
          <div className="flex flex-col gap-3 p-6">
            <h2 className="m-0 text-[15px] font-semibold">Saving recording…</h2>
            <div role="progressbar" aria-label="Saving progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((state.progress ?? 0) * 100)} className="h-1.5 overflow-hidden rounded-full bg-elevated">
              <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${Math.round((state.progress ?? 0) * 100)}%` }} />
            </div>
            <p className="m-0 text-[13px] text-secondary">Converting to MP4. Please keep PhCapture open.</p>
          </div>
        )}

        {phase === 'error' && (
          <div className="flex flex-col gap-4 p-6">
            <div className="flex items-start gap-3">
              <TriangleAlert size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
              <div>
                <h2 className="m-0 text-[15px] font-semibold">Recording problem</h2>
                <p className="m-0 mt-1 text-[13px] text-secondary">{state.error}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button ref={closeRef} onClick={onDismiss}>
                Close
              </Button>
            </div>
          </div>
        )}

        {phase === 'done' && result && (
          <div className="flex flex-col gap-4 p-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-success" />
              <div className="min-w-0 flex-1">
                <h2 className="m-0 text-[15px] font-semibold">{result.recovered ? 'Recording recovered' : 'Recording saved'}</h2>
                <p className="m-0 mt-1 truncate text-[13px] text-secondary" title={result.path}>
                  {result.name}
                </p>
              </div>
              <button ref={closeRef} type="button" aria-label="Close" onClick={onDismiss} className="rounded-lg p-1.5 text-secondary hover:bg-elevated hover:text-primary">
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <dl className="m-0 grid grid-cols-4 gap-3 rounded-[10px] bg-elevated p-4 text-[13px]">
              <div>
                <dt className="text-muted">Duration</dt>
                <dd className="m-0 font-medium">{formatDuration(result.durationMs)}</dd>
              </div>
              <div>
                <dt className="text-muted">Resolution</dt>
                <dd className="m-0 font-medium">{result.width ? `${result.width} × ${result.height}` : 'Unknown'}</dd>
              </div>
              <div>
                <dt className="text-muted">Size</dt>
                <dd className="m-0 font-medium">{formatBytes(result.bytes)}</dd>
              </div>
              <div>
                <dt className="text-muted">Format</dt>
                <dd className="m-0 font-medium">{result.format.toUpperCase()}</dd>
              </div>
            </dl>
            {[result.note, ...(result.warnings ?? [])].filter(Boolean).map((message) => (
              <p key={message} className="m-0 rounded-lg bg-warning/10 px-3 py-2 text-[13px] text-warning">
                ! {message}
              </p>
            ))}
            <div className="flex gap-2">
              <Button variant="primary" onClick={() => api.openFile(result.path)}>
                <Play size={14} aria-hidden="true" /> Open
              </Button>
              <Button onClick={() => api.showFile(result.path)}>
                <FolderSearch size={14} aria-hidden="true" /> Show in folder
              </Button>
              <Button variant="ghost" className="ml-auto" onClick={onRecordAgain}>
                <RotateCcw size={14} aria-hidden="true" /> Record again
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
