import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Circle, GripVertical, Highlighter, Pencil, Square, Trash2, Type, Undo2 } from 'lucide-react'
import { ANNOTATION_COLORS, ANNOTATION_FONT_SIZE, ANNOTATION_WIDTHS, addPoint } from '@shared/annotations.js'
import { drawObject } from '../editor/render.js'

const TOOLS = [
  { id: 'pen', label: 'Pen', icon: Pencil, key: 'p' },
  { id: 'highlight', label: 'Highlighter', icon: Highlighter, key: 'h' },
  { id: 'arrow', label: 'Arrow', icon: ArrowUpRight, key: 'a' },
  { id: 'rect', label: 'Rectangle', icon: Square, key: 'r' },
  { id: 'ellipse', label: 'Ellipse', icon: Circle, key: 'e' },
  { id: 'text', label: 'Text', icon: Type, key: 't' }
]
const COLOR_NAMES = { '#EF4444': 'Red', '#F59E0B': 'Amber', '#22C55E': 'Green', '#33B6EF': 'Blue', '#F1F5F9': 'White' }
const SEND_INTERVAL_MS = 50

function ToolButton({ label, pressed, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-150 ${pressed ? 'bg-accent/20 text-accent' : 'text-primary hover:bg-elevated'}`}
    >
      {children}
    </button>
  )
}

// Full-display drawing layer used while recording (ANN-01 to ANN-07).
export function AnnotationOverlay({ api }) {
  const canvasRef = useRef(null)
  const [context, setContext] = useState(null)
  const [annotating, setAnnotating] = useState(false)
  const [objects, setObjects] = useState([])
  const [draft, setDraft] = useState(null)
  const [tool, setTool] = useState('pen')
  const [color, setColor] = useState(ANNOTATION_COLORS[0])
  const [textInput, setTextInput] = useState(null) // { x, y, value }
  const [toolbar, setToolbar] = useState({ x: null, y: 16, collapsed: false })
  const lastSend = useRef(0)
  const dragRef = useRef(null)

  useEffect(() => {
    let active = true
    api.getContext().then((result) => {
      if (!active || !result.ok) return
      setContext(result.data)
      setAnnotating(result.data.annotating)
    })
    const unsubscribe = api.onState((next) => setAnnotating(Boolean(next.annotating)))
    return () => {
      active = false
      unsubscribe()
    }
  }, [api])

  // Sends the drawings to the recording. Moves are throttled; finished changes always go.
  const send = useCallback(
    (list, force) => {
      const now = performance.now()
      if (!force && now - lastSend.current < SEND_INTERVAL_MS) return
      lastSend.current = now
      api.update(list)
    },
    [api]
  )

  const commitObjects = useCallback(
    (next) => {
      setObjects(next)
      send(next, true)
    },
    [send]
  )

  // Redraw at device resolution.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    const width = window.innerWidth
    const height = window.innerHeight
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio)
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio)
    const ctx = canvas.getContext('2d')
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, width, height)
    for (const object of draft ? [...objects, draft] : objects) drawObject(ctx, object)
  }, [objects, draft])

  const undo = useCallback(() => commitObjects(objects.slice(0, -1)), [objects, commitObjects])
  const clear = useCallback(() => commitObjects([]), [commitObjects])
  const finish = useCallback(() => {
    setTextInput(null)
    setDraft(null)
    api.done()
  }, [api])

  useEffect(() => {
    if (!annotating) return undefined
    const onKey = (event) => {
      if (textInput) return
      const mod = event.metaKey || event.ctrlKey
      if (event.key === 'Escape') finish()
      else if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        undo()
      } else if (!mod) {
        const match = TOOLS.find((t) => t.key === event.key.toLowerCase())
        if (match) setTool(match.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [annotating, textInput, finish, undo])

  function commitText() {
    if (textInput?.value.trim()) {
      commitObjects([...objects, { type: 'text', color, text: textInput.value, x1: textInput.x, y1: textInput.y, fontSize: ANNOTATION_FONT_SIZE }])
    }
    setTextInput(null)
  }

  function onPointerDown(event) {
    if (!annotating || event.button !== 0) return
    const x = event.clientX
    const y = event.clientY
    if (tool === 'text') {
      if (textInput) commitText()
      setTextInput({ x, y, value: '' })
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const width = ANNOTATION_WIDTHS[tool]
    setDraft(tool === 'pen' || tool === 'highlight' ? { type: tool, color, width, points: [[x, y]] } : { type: tool, color, width, x1: x, y1: y, x2: x, y2: y })
  }

  function onPointerMove(event) {
    if (!draft) return
    const x = event.clientX
    const y = event.clientY
    const next = draft.points ? { ...draft, points: addPoint(draft.points, [x, y]) } : { ...draft, x2: x, y2: y }
    setDraft(next)
    send([...objects, next], false)
  }

  function onPointerUp() {
    if (!draft) return
    const tiny = !draft.points && Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < 4
    if (!tiny) commitObjects([...objects, draft])
    setDraft(null)
  }

  function startToolbarDrag(event) {
    const bar = event.currentTarget.closest('[data-toolbar]').getBoundingClientRect()
    dragRef.current = { dx: event.clientX - bar.left, dy: event.clientY - bar.top }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function moveToolbar(event) {
    if (!dragRef.current) return
    setToolbar((t) => ({
      ...t,
      x: Math.max(0, Math.min(window.innerWidth - 120, event.clientX - dragRef.current.dx)),
      y: Math.max(0, Math.min(window.innerHeight - 48, event.clientY - dragRef.current.dy))
    }))
  }

  const region = context?.region
  return (
    <div className="relative h-full w-full select-none" style={{ cursor: annotating ? (tool === 'text' ? 'text' : 'crosshair') : 'default' }}>
      <canvas
        ref={canvasRef}
        aria-label="Drawing layer"
        className="absolute inset-0 h-full w-full"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      />
      {annotating && region && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute border-2 border-dashed border-accent/70"
          style={{ left: region.x, top: region.y, width: region.width, height: region.height }}
        />
      )}
      {annotating && textInput && (
        <input
          autoFocus
          aria-label="Text to add"
          value={textInput.value}
          onChange={(e) => setTextInput({ ...textInput, value: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitText()
            if (e.key === 'Escape') setTextInput(null)
          }}
          onBlur={commitText}
          className="absolute rounded border border-accent bg-black/40 px-1 font-semibold outline-none"
          style={{ left: textInput.x, top: textInput.y, color, fontSize: ANNOTATION_FONT_SIZE, minWidth: 160 }}
        />
      )}
      {annotating && (
        <div
          data-toolbar
          role="toolbar"
          aria-label="Drawing tools"
          className="absolute flex items-center gap-1 rounded-xl border border-subtle bg-surface/95 p-1.5 shadow-2xl"
          style={toolbar.x === null ? { left: '50%', top: toolbar.y, transform: 'translateX(-50%)' } : { left: toolbar.x, top: toolbar.y }}
        >
          <span
            aria-hidden="true"
            title="Move the toolbar"
            className="flex h-8 w-5 cursor-grab items-center justify-center text-muted"
            onPointerDown={startToolbarDrag}
            onPointerMove={moveToolbar}
            onPointerUp={() => (dragRef.current = null)}
          >
            <GripVertical size={14} />
          </span>
          {!toolbar.collapsed && (
            <>
              {TOOLS.map(({ id, label, icon: Icon, key }) => (
                <ToolButton key={id} label={`${label} (${key.toUpperCase()})`} pressed={tool === id} onClick={() => setTool(id)}>
                  <Icon size={16} aria-hidden="true" />
                </ToolButton>
              ))}
              <span className="mx-1 h-6 w-px bg-subtle" aria-hidden="true" />
              {ANNOTATION_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={COLOR_NAMES[c]}
                  title={COLOR_NAMES[c]}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={`h-6 w-6 rounded-full border-2 ${color === c ? 'border-primary' : 'border-transparent'}`}
                  style={{ background: c }}
                />
              ))}
              <span className="mx-1 h-6 w-px bg-subtle" aria-hidden="true" />
              <ToolButton label="Undo" onClick={undo}>
                <Undo2 size={16} aria-hidden="true" />
              </ToolButton>
              <ToolButton label="Clear all" onClick={clear}>
                <Trash2 size={16} aria-hidden="true" />
              </ToolButton>
            </>
          )}
          <ToolButton label={toolbar.collapsed ? 'Show tools' : 'Hide tools'} onClick={() => setToolbar((t) => ({ ...t, collapsed: !t.collapsed }))}>
            {toolbar.collapsed ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronUp size={16} aria-hidden="true" />}
          </ToolButton>
          <button type="button" onClick={finish} className="ml-1 flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-[13px] font-semibold text-on-accent hover:bg-accent-hover">
            <Check size={14} aria-hidden="true" /> Done
          </button>
        </div>
      )}
    </div>
  )
}
