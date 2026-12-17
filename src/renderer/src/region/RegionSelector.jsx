import { useCallback, useEffect, useRef, useState } from 'react'
import { HANDLE_CURSORS, HANDLES, fromPoints, handlePosition, isUsable, moveRect, resizeRect } from './selection.js'

// Full-screen frozen screenshot with a draggable, resizable selection.
export function RegionSelector({ api }) {
  const [context, setContext] = useState(null)
  const [imageUrl, setImageUrl] = useState(null)
  const [rect, setRect] = useState(null)
  const dragRef = useRef(null)
  const rootRef = useRef(null)

  useEffect(() => {
    let url = null
    api.getContext().then((result) => {
      if (!result.ok) {
        api.cancel()
        return
      }
      setContext(result.data)
      url = URL.createObjectURL(new Blob([result.data.preview], { type: 'image/jpeg' }))
      setImageUrl(url)
    })
    rootRef.current?.focus()
    return () => url && URL.revokeObjectURL(url)
  }, [api])

  const bounds = () => ({ width: window.innerWidth, height: window.innerHeight })
  // Pointer position, kept inside the screen even when the pointer leaves it.
  const point = (event) => ({
    x: Math.min(Math.max(0, event.clientX), window.innerWidth),
    y: Math.min(Math.max(0, event.clientY), window.innerHeight)
  })

  const confirm = useCallback(() => {
    const selection = isUsable(rect) ? rect : { x: 0, y: 0, ...bounds() }
    api.confirm(selection)
  }, [api, rect])

  const onKeyDown = (event) => {
    if (event.key === 'Escape') api.cancel()
    else if (event.key === 'Enter') confirm()
    else if (rect && event.key.startsWith('Arrow')) {
      const step = event.shiftKey ? 10 : 1
      const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
      setRect(moveRect(rect, dx, dy, bounds()))
      event.preventDefault()
    }
  }

  const onPointerDown = (event, mode = 'new', handle = null) => {
    if (event.button !== 0) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { mode, handle, start: point(event), startRect: rect }
    if (mode === 'new') setRect({ ...point(event), width: 0, height: 0 })
  }

  const onPointerMove = (event) => {
    const drag = dragRef.current
    if (!drag) return
    const p = point(event)
    if (drag.mode === 'new') setRect(fromPoints(drag.start, p))
    else if (drag.mode === 'move') setRect(moveRect(drag.startRect, p.x - drag.start.x, p.y - drag.start.y, bounds()))
    else setRect(resizeRect(drag.startRect, drag.handle, p, bounds()))
  }

  const onPointerUp = () => {
    dragRef.current = null
  }

  const scale = context ? context.imageWidth / window.innerWidth : 1
  const usable = isUsable(rect)

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="application"
      aria-label="Select a region. Drag to select, Enter to capture, Escape to cancel."
      onKeyDown={onKeyDown}
      onPointerDown={(e) => onPointerDown(e, 'new')}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDoubleClick={confirm}
      className="fixed inset-0 cursor-crosshair outline-none select-none"
      style={{ backgroundImage: imageUrl ? `url(${imageUrl})` : undefined, backgroundSize: '100% 100%' }}
    >
      {/* Dim everything except the selection. */}
      <div className="pointer-events-none absolute inset-0 bg-black/45" style={usable ? { clipPath: dimClip(rect) } : undefined} />

      {usable && (
        <>
          <div
            className="absolute cursor-move border-2 border-[#33B6EF]"
            style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
            onPointerDown={(e) => onPointerDown(e, 'move')}
          />
          {HANDLES.map((handle) => {
            const pos = handlePosition(rect, handle)
            return (
              <div
                key={handle}
                className="absolute h-3 w-3 rounded-sm border-2 border-[#33B6EF] bg-white"
                style={{ left: pos.x - 6, top: pos.y - 6, cursor: HANDLE_CURSORS[handle] }}
                onPointerDown={(e) => onPointerDown(e, 'resize', handle)}
              />
            )
          })}
          <div
            className="pointer-events-none absolute rounded bg-[#33B6EF] px-1.5 py-0.5 text-[11px] font-semibold text-[#0B1220]"
            style={{ left: rect.x, top: Math.max(0, rect.y - 24) }}
          >
            {Math.round(rect.width * scale)} × {Math.round(rect.height * scale)}
          </div>
          <div
            className="absolute flex gap-1.5"
            style={{ left: Math.min(rect.x + rect.width - 172, window.innerWidth - 180), top: Math.min(rect.y + rect.height + 8, window.innerHeight - 44) }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={() => api.cancel()} className="h-8 rounded-lg bg-[#1C2940] px-3 text-[13px] text-[#F1F5F9]">
              Cancel
            </button>
            <button type="button" onClick={confirm} className="h-8 rounded-lg bg-[#33B6EF] px-3 text-[13px] font-semibold text-[#0B1220]">
              Capture
            </button>
          </div>
        </>
      )}

      {!usable && (
        <div className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-xl bg-[#1C2940]/95 px-4 py-2.5 text-[13px] text-[#F1F5F9] shadow-lg">
          Drag to select an area · Enter captures the whole screen · Esc cancels
        </div>
      )}
    </div>
  )
}

// A polygon covering the screen with a rectangular hole for the selection.
function dimClip(r) {
  const x1 = `${r.x}px`
  const y1 = `${r.y}px`
  const x2 = `${r.x + r.width}px`
  const y2 = `${r.y + r.height}px`
  return `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${x1} ${y1}, ${x2} ${y1}, ${x2} ${y2}, ${x1} ${y2}, ${x1} ${y1})`
}
