import { useCallback, useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'
import { Button } from './ui.jsx'

// Lists displays and windows from the main process and selects one for capture.
export function SourcePicker({ selected, onSelect, types = ['screen', 'window'] }) {
  const [sources, setSources] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)
  const typesKey = types.join(',')

  const refresh = useCallback(async () => {
    setLoading(true)
    const result = await window.lab.listSources(typesKey.split(','))
    setLoading(false)
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    setError(null)
    setSources(result.data)
  }, [typesKey])

  useEffect(() => {
    refresh()
  }, [refresh])

  const choose = async (source) => {
    const result = await window.lab.selectSource(source.id)
    if (result.ok) onSelect(source)
    else setError(result.error.message)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-secondary">Choose what to capture</span>
        <Button variant="ghost" onClick={refresh} disabled={loading}>
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </Button>
      </div>
      {error && <p className="m-0 text-[13px] text-warning">! {error}</p>}
      {loading && sources.length === 0 && <p className="m-0 text-[13px] text-secondary">Looking for displays and windows…</p>}
      {!error && sources.length === 0 && !loading && (
        <p className="m-0 text-[13px] text-secondary">
          No sources found. On macOS, allow Screen Recording for this app in System Settings, then restart it.
        </p>
      )}
      <div className="grid max-h-[300px] grid-cols-3 gap-2.5 overflow-y-auto pr-1">
        {sources.map((source) => {
          const isSelected = selected?.id === source.id
          return (
            <button
              key={source.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => choose(source)}
              className={`flex flex-col gap-1.5 rounded-[10px] border-2 bg-elevated p-2 text-left ${
                isSelected ? 'border-accent' : 'border-transparent hover:border-subtle'
              }`}
            >
              {source.thumbnail ? (
                <img src={source.thumbnail} alt="" className="aspect-video w-full rounded-md bg-app object-contain" />
              ) : (
                <span className="block aspect-video w-full rounded-md bg-app" />
              )}
              <span className="truncate text-xs font-medium">{source.name}</span>
              <span className="text-[11px] text-muted">{source.kind === 'screen' ? 'Display' : 'Window'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
