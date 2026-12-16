import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

// Modal list of displays or windows to capture.
export function Picker({ title, items, loading, error, onPick, onClose }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/50 p-8" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-full w-full max-w-[760px] flex-col rounded-[14px] border border-subtle bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-subtle px-5 py-3.5">
          <h2 className="m-0 text-[15px] font-semibold">{title}</h2>
          <button ref={closeRef} type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-secondary hover:bg-elevated hover:text-primary">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">
          {loading && <p className="m-0 text-[13px] text-secondary">Looking…</p>}
          {error && <p className="m-0 text-[13px] text-danger">✕ {error}</p>}
          {!loading && !error && items.length === 0 && <p className="m-0 text-[13px] text-secondary">Nothing to capture was found.</p>}
          <div className="grid grid-cols-3 gap-3">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPick(item)}
                className="flex flex-col gap-2 rounded-[10px] border-2 border-transparent bg-elevated p-2.5 text-left hover:border-accent"
              >
                {item.thumbnail ? (
                  <img src={item.thumbnail} alt="" className="aspect-video w-full rounded-md bg-app object-contain" />
                ) : (
                  <span className="flex aspect-video w-full items-center justify-center rounded-md bg-app text-xs text-muted">{item.placeholder ?? 'No preview'}</span>
                )}
                <span className="line-clamp-2 text-[13px] font-medium">{item.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
