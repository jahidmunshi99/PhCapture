import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Circle,
  Copy,
  Crop,
  Minus,
  MousePointer2,
  Redo2,
  Save,
  Square,
  Trash2,
  Type,
  Undo2
} from 'lucide-react'
import { Button } from '../components/ui.jsx'
import {
  ASPECT_RATIOS,
  COLORS,
  FONT_SIZES,
  SHAPE_TOOLS,
  STROKE_WIDTHS,
  addObject,
  commit,
  createDocument,
  createHistory,
  dragRect,
  hitTest,
  moveObject,
  newId,
  redo,
  removeObject,
  setCrop,
  undo,
  updateObject,
  visibleArea
} from './model.js'
import { drawObject, exportImage, measureTextWith, textFont } from './render.js'

const TOOL_BUTTONS = [
  { id: 'select', label: 'Select and move', key: 'V', icon: MousePointer2 },
  { id: 'crop', label: 'Crop', key: 'C', icon: Crop },
  { id: 'arrow', label: 'Arrow', key: 'A', icon: ArrowUpRight },
  { id: 'line', label: 'Line', key: 'L', icon: Minus },
  { id: 'rect', label: 'Rectangle', key: 'R', icon: Square },
  { id: 'ellipse', label: 'Ellipse', key: 'E', icon: Circle },
  { id: 'text', label: 'Text', key: 'T', icon: Type }
]

const COLOR_NAMES = { '#EF4444': 'Red', '#F59E0B': 'Amber', '#22C55E': 'Green', '#33B6EF': 'Blue', '#8B5CF6': 'Purple', '#F1F5F9': 'White', '#0B1220': 'Black' }

function loadBitmap(bytes) {
  return createImageBitmap(new Blob([bytes], { type: 'image/png' }))
}

export function Editor({ capture, format, onClose, onSaved, onUnsavedChange }) {
  const [image, setImage] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [history, setHistory] = useState(() => createHistory(createDocument(capture.width, capture.height)))
  const [tool, setTool] = useState('arrow')
  const [color, setColor] = useState(COLORS[0])
  const [strokeWidth, setStrokeWidth] = useState(STROKE_WIDTHS[1])
  const [fontSize, setFontSize] = useState(FONT_SIZES[1])
  const [aspect, setAspect] = useState('free')
  const [selectedId, setSelectedId] = useState(null)
  const [draft, setDraft] = useState(null) // object or crop rect being drawn
  const [textInput, setTextInput] = useState(null) // { x, y } in image px
  const [viewScale, setViewScale] = useState(1)
  const [status, setStatus] = useState(null)
  const [busy, setBusy] = useState(false)
  const [keptDoc, setKeptDoc] = useState(null) // the edits last saved or copied
  const canvasRef = useRef(null)
  const stageRef = useRef(null)
  const dragRef = useRef(null)

  const doc = history.present
  const unsaved = history.past.length > 0 && doc !== keptDoc
  useEffect(() => onUnsavedChange?.(unsaved), [onUnsavedChange, unsaved])
  const cropping = tool === 'crop'
  // While cropping, show the whole image so the crop can grow again.
  const area = cropping ? { x: 0, y: 0, width: doc.width, height: doc.height } : visibleArea(doc)
  const selected = doc.objects.find((o) => o.id === selectedId) ?? null

  useEffect(() => {
    let active = true
    window.phcapture.capture.getImage(capture.captureId).then(async (result) => {
      if (!active) return
      if (!result.ok) {
        setLoadError(result.error.message)
        return
      }
      setImage(await loadBitmap(result.data.png))
    })
    return () => {
      active = false
    }
  }, [capture.captureId])

  // Fit the visible area into the stage.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return undefined
    const fit = () => {
      const pad = 48
      const scale = Math.min((stage.clientWidth - pad) / area.width, (stage.clientHeight - pad) / area.height, 1)
      setViewScale(Math.max(0.05, scale))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [area.width, area.height])

  // Draw.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image) return
    const dpr = window.devicePixelRatio || 1
    const s = viewScale * dpr
    canvas.width = Math.round(area.width * s)
    canvas.height = Math.round(area.height * s)
    canvas.style.width = `${Math.round(area.width * viewScale)}px`
    canvas.style.height = `${Math.round(area.height * viewScale)}px`
    const ctx = canvas.getContext('2d')
    ctx.setTransform(s, 0, 0, s, -area.x * s, -area.y * s)
    ctx.drawImage(image, 0, 0)
    doc.objects.forEach((o) => drawObject(ctx, o))
    if (draft && draft.type) drawObject(ctx, draft)

    const outline = (b) => {
      ctx.save()
      ctx.setLineDash([6 / viewScale, 4 / viewScale])
      ctx.lineWidth = 1.5 / viewScale
      ctx.strokeStyle = '#33B6EF'
      ctx.strokeRect(b.x, b.y, b.width, b.height)
      ctx.restore()
    }
    if (selected && !cropping) {
      const m = measureTextWith(ctx)
      const pad = (selected.width ?? 0) / 2 + 4 / viewScale
      const b = selected.type === 'text' ? { x: selected.x1, y: selected.y1, width: m(selected), height: selected.fontSize * 1.25 } : null
      const box = b ?? {
        x: Math.min(selected.x1, selected.x2),
        y: Math.min(selected.y1, selected.y2),
        width: Math.abs(selected.x2 - selected.x1),
        height: Math.abs(selected.y2 - selected.y1)
      }
      outline({ x: box.x - pad, y: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 })
    }
    if (cropping) {
      const crop = draft?.crop ?? doc.crop
      if (crop) {
        ctx.save()
        ctx.fillStyle = 'rgba(0,0,0,0.55)'
        ctx.beginPath()
        ctx.rect(0, 0, doc.width, doc.height)
        ctx.rect(crop.x, crop.y, crop.width, crop.height)
        ctx.fill('evenodd')
        ctx.restore()
        outline(crop)
      }
    }
  }, [image, doc, draft, viewScale, area.x, area.y, area.width, area.height, selected, cropping])

  const apply = useCallback((change) => setHistory((h) => commit(h, change)), [])

  const toImagePoint = (event) => {
    const rect = canvasRef.current.getBoundingClientRect()
    return { x: (event.clientX - rect.left) / viewScale + area.x, y: (event.clientY - rect.top) / viewScale + area.y }
  }

  const measure = useCallback((o) => measureTextWith(canvasRef.current.getContext('2d'))(o), [])

  const onPointerDown = (event) => {
    if (event.button !== 0 || !image) return
    const p = toImagePoint(event)
    event.currentTarget.setPointerCapture(event.pointerId)
    if (tool === 'select') {
      const hit = hitTest(doc.objects, p, 6 / viewScale, measure)
      setSelectedId(hit?.id ?? null)
      if (hit) dragRef.current = { mode: 'move', id: hit.id, start: p, last: p }
      return
    }
    if (tool === 'text') return
    if (cropping) {
      dragRef.current = { mode: 'crop', start: p }
      setDraft({ crop: { x: p.x, y: p.y, width: 0, height: 0 } })
      return
    }
    dragRef.current = { mode: 'shape', start: p }
    setDraft({ id: newId(), type: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color, width: strokeWidth })
  }

  const onPointerMove = (event) => {
    const drag = dragRef.current
    if (!drag) return
    const p = toImagePoint(event)
    if (drag.mode === 'shape') setDraft((d) => ({ ...d, x2: p.x, y2: p.y }))
    else if (drag.mode === 'crop') {
      const ratio = ASPECT_RATIOS.find((a) => a.id === aspect)?.ratio ?? null
      setDraft({ crop: dragRect(drag.start, p, { ratio, bounds: { width: doc.width, height: doc.height } }) })
    } else if (drag.mode === 'move') {
      // Move live without filling the undo history; one entry is recorded on release.
      setHistory((h) => ({ ...h, present: moveObject(drag.id, p.x - drag.last.x, p.y - drag.last.y)(h.present) }))
      drag.last = p
    }
  }

  const onPointerUp = (event) => {
    const drag = dragRef.current
    dragRef.current = null
    if (tool === 'text' && event.button === 0 && image) {
      const stage = stageRef.current.getBoundingClientRect()
      setTextInput({ ...toImagePoint(event), left: event.clientX - stage.left, top: event.clientY - stage.top })
      return
    }
    if (!drag) return
    if (drag.mode === 'shape' && draft) {
      const length = Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1)
      if (length * viewScale >= 3) {
        apply(addObject(draft))
        setSelectedId(draft.id)
      }
      setDraft(null)
    } else if (drag.mode === 'crop') {
      const crop = draft?.crop
      setDraft(null)
      if (crop && crop.width * viewScale >= 4 && crop.height * viewScale >= 4) apply(setCrop(crop))
    } else if (drag.mode === 'move') {
      const dx = drag.last.x - drag.start.x
      const dy = drag.last.y - drag.start.y
      if (dx || dy) {
        // Put the object back, then record the whole move as one undo step.
        setHistory((h) => commit({ ...h, present: moveObject(drag.id, -dx, -dy)(h.present) }, moveObject(drag.id, dx, dy)))
      }
    }
  }

  const commitText = (value) => {
    const text = value.trim()
    if (text && textInput) {
      const object = { id: newId(), type: 'text', x1: textInput.x, y1: textInput.y, text, color, fontSize }
      apply(addObject(object))
      setSelectedId(object.id)
    }
    setTextInput(null)
  }

  const changeColor = (value) => {
    setColor(value)
    if (selected) apply(updateObject(selected.id, { color: value }))
  }
  const changeWidth = (value) => {
    setStrokeWidth(value)
    if (selected && selected.type !== 'text') apply(updateObject(selected.id, { width: value }))
  }
  const changeFontSize = (value) => {
    setFontSize(value)
    if (selected?.type === 'text') apply(updateObject(selected.id, { fontSize: value }))
  }
  const deleteSelected = useCallback(() => {
    if (!selectedId) return
    apply(removeObject(selectedId))
    setSelectedId(null)
  }, [apply, selectedId])

  const copy = useCallback(async () => {
    if (!image) return
    setBusy(true)
    try {
      const { bytes } = await exportImage(image, history.present, 'png')
      const result = await window.phcapture.screenshot.copy(bytes)
      if (result.ok) setKeptDoc(history.present)
      setStatus(result.ok ? { tone: 'success', text: 'Copied to the clipboard.' } : { tone: 'danger', text: result.error.message })
    } finally {
      setBusy(false)
    }
  }, [image, history.present])

  const save = useCallback(
    async (saveAs) => {
      if (!image) return
      setBusy(true)
      try {
        const { bytes, width, height } = await exportImage(image, history.present, format)
        const result = await window.phcapture.screenshot.save({ bytes, format, width, height, saveAs })
        if (!result.ok) setStatus({ tone: 'danger', text: result.error.message })
        else if (!result.data.canceled) {
          setKeptDoc(history.present)
          setStatus({ tone: 'success', text: `Saved ${result.data.name}`, path: result.data.path })
          onSaved?.(result.data)
        }
      } finally {
        setBusy(false)
      }
    },
    [image, history.present, format, onSaved]
  )

  // Keyboard shortcuts (ignored while typing text).
  useEffect(() => {
    const onKey = (event) => {
      if (event.target instanceof HTMLInputElement) return
      const mod = event.ctrlKey || event.metaKey
      const key = event.key.toLowerCase()
      if (mod && key === 'z' && !event.shiftKey) setHistory(undo)
      else if (mod && (key === 'y' || (key === 'z' && event.shiftKey))) setHistory(redo)
      else if (mod && key === 'c') copy()
      else if (mod && key === 's') save(event.shiftKey)
      else if (!mod && (key === 'delete' || key === 'backspace')) deleteSelected()
      else if (!mod && key === 'escape') setSelectedId(null)
      else if (!mod && !event.altKey) {
        const match = TOOL_BUTTONS.find((t) => t.key.toLowerCase() === key)
        if (match) setTool(match.id)
        else return
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [copy, save, deleteSelected])

  const showWidth = SHAPE_TOOLS.includes(tool) || (selected && selected.type !== 'text')
  const showFont = tool === 'text' || selected?.type === 'text'
  const cursor = tool === 'select' ? 'default' : tool === 'text' ? 'text' : 'crosshair'

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-subtle bg-sidebar px-4">
        <Button variant="ghost" onClick={onClose}>
          <ArrowLeft size={16} aria-hidden="true" /> Home
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-[15px] font-semibold">{capture.title ?? 'Screenshot'}</h1>
          <div className="text-xs text-secondary">
            {area.width} × {area.height} px{doc.crop && !cropping ? ' · cropped' : ''}
          </div>
        </div>
        <Button variant="ghost" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={history.past.length === 0} onClick={() => setHistory(undo)} className="px-2.5">
          <Undo2 size={16} aria-hidden="true" />
        </Button>
        <Button variant="ghost" aria-label="Redo" title="Redo (Ctrl+Shift+Z)" disabled={history.future.length === 0} onClick={() => setHistory(redo)} className="px-2.5">
          <Redo2 size={16} aria-hidden="true" />
        </Button>
        <span className="mx-1 h-6 w-px bg-subtle" aria-hidden="true" />
        <Button onClick={copy} disabled={!image || busy} title="Copy (Ctrl+C)">
          <Copy size={14} aria-hidden="true" /> Copy
        </Button>
        <Button onClick={() => save(true)} disabled={!image || busy} title="Save as (Ctrl+Shift+S)">
          Save as…
        </Button>
        <Button variant="primary" onClick={() => save(false)} disabled={!image || busy} title="Save (Ctrl+S)">
          <Save size={14} aria-hidden="true" /> Save {format === 'jpeg' ? 'JPEG' : 'PNG'}
        </Button>
      </header>

      <div className="flex min-h-0 flex-1">
        <div role="toolbar" aria-label="Editing tools" aria-orientation="vertical" className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-subtle bg-sidebar py-3">
          {TOOL_BUTTONS.map(({ id, label, key, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-pressed={tool === id}
              title={`${label} (${key})`}
              onClick={() => {
                setTool(id)
                if (id !== 'select') setSelectedId(null)
              }}
              className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors duration-150 ${
                tool === id ? 'bg-accent text-on-accent' : 'text-secondary hover:bg-elevated hover:text-primary'
              }`}
            >
              <Icon size={18} aria-hidden="true" />
            </button>
          ))}
        </div>

        <div ref={stageRef} className="relative flex min-w-0 flex-1 items-center justify-center overflow-hidden bg-app">
          {loadError && <p className="text-danger">✕ {loadError}</p>}
          {!image && !loadError && <p className="text-secondary">Loading screenshot…</p>}
          <canvas
            ref={canvasRef}
            aria-label="Screenshot being edited"
            className={`shadow-[0_8px_30px_rgba(0,0,0,0.35)] ${image ? '' : 'hidden'}`}
            style={{ cursor, touchAction: 'none' }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />
          {textInput && (
            <TextInput
              key={`${textInput.x}-${textInput.y}`}
              style={{
                left: textInput.left,
                top: textInput.top,
                color,
                font: textFont({ fontSize: fontSize * viewScale })
              }}
              onDone={commitText}
            />
          )}
          {status && (
            <div role="status" className={`absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-subtle bg-elevated px-4 py-2.5 text-[13px] shadow-lg ${status.tone === 'danger' ? 'text-danger' : 'text-primary'}`}>
              {status.tone === 'danger' ? '✕' : '✓'} {status.text}
              {status.path && (
                <button type="button" className="text-accent hover:underline" onClick={() => window.phcapture.recent.showInFolder(status.path)}>
                  Show in folder
                </button>
              )}
              <button type="button" aria-label="Dismiss" className="text-secondary hover:text-primary" onClick={() => setStatus(null)}>
                ×
              </button>
            </div>
          )}
        </div>

        <aside aria-label="Properties" className="flex w-60 shrink-0 flex-col gap-5 overflow-y-auto border-l border-subtle bg-sidebar p-4">
          {cropping ? (
            <>
              <Section title="Aspect ratio">
                <div className="flex flex-wrap gap-1.5">
                  {ASPECT_RATIOS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      aria-pressed={aspect === a.id}
                      onClick={() => setAspect(a.id)}
                      className={`h-8 rounded-lg px-3 text-[13px] ${aspect === a.id ? 'bg-accent text-on-accent font-semibold' : 'bg-elevated text-secondary hover:text-primary'}`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </Section>
              <p className="m-0 text-[13px] text-secondary">Drag on the image to choose the area to keep.</p>
              <div className="flex flex-col gap-2">
                <Button variant="primary" onClick={() => setTool('select')}>Done</Button>
                <Button disabled={!doc.crop} onClick={() => apply(setCrop(null))}>Remove crop</Button>
              </div>
            </>
          ) : (
            <>
              <Section title="Color">
                <div className="grid grid-cols-7 gap-1.5">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={COLOR_NAMES[c]}
                      aria-pressed={color === c}
                      onClick={() => changeColor(c)}
                      className={`h-6 w-6 rounded-full border ${color === c ? 'ring-2 ring-accent ring-offset-2 ring-offset-sidebar' : ''} border-subtle`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </Section>
              {showWidth && (
                <Section title="Line width">
                  <div className="flex gap-1.5">
                    {STROKE_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        aria-pressed={(selected && selected.type !== 'text' ? selected.width : strokeWidth) === w}
                        onClick={() => changeWidth(w)}
                        className={`flex h-8 flex-1 items-center justify-center rounded-lg ${(selected && selected.type !== 'text' ? selected.width : strokeWidth) === w ? 'bg-accent/20 text-accent' : 'bg-elevated text-secondary'}`}
                      >
                        <span className="sr-only">{w} pixels</span>
                        <span aria-hidden="true" className="w-8 rounded-full bg-current" style={{ height: Math.max(2, w / 1.5) }} />
                      </button>
                    ))}
                  </div>
                </Section>
              )}
              {showFont && (
                <Section title="Text size">
                  <div className="flex gap-1.5">
                    {FONT_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={(selected?.type === 'text' ? selected.fontSize : fontSize) === size}
                        onClick={() => changeFontSize(size)}
                        className={`h-8 flex-1 rounded-lg text-[13px] ${(selected?.type === 'text' ? selected.fontSize : fontSize) === size ? 'bg-accent/20 font-semibold text-accent' : 'bg-elevated text-secondary'}`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                </Section>
              )}
              {selected && (
                <Button onClick={deleteSelected}>
                  <Trash2 size={14} aria-hidden="true" /> Delete selected
                </Button>
              )}
              <p className="m-0 mt-auto text-xs text-muted">
                Shortcuts: V select, C crop, A arrow, L line, R rectangle, E ellipse, T text. Delete removes the selected item.
              </p>
            </>
          )}
        </aside>
      </div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="m-0 text-xs font-semibold text-secondary">{title}</h2>
      {children}
    </section>
  )
}

function TextInput({ style, onDone }) {
  const ref = useRef(null)
  useEffect(() => ref.current?.focus(), [])
  return (
    <input
      ref={ref}
      aria-label="Text to add"
      placeholder="Type, then press Enter"
      className="absolute min-w-[160px] border border-dashed border-accent bg-transparent p-0 outline-none placeholder:text-muted"
      style={style}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onDone(event.currentTarget.value)
        if (event.key === 'Escape') onDone('')
      }}
      onBlur={(event) => onDone(event.currentTarget.value)}
    />
  )
}
