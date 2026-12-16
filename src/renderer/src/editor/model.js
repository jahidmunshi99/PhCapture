// Editor document and undo history. Everything is in image pixel coordinates,
// so editing stays non-destructive until export (EDT-07, EDT-08).

export const TOOLS = ['select', 'crop', 'arrow', 'line', 'rect', 'ellipse', 'text']
export const SHAPE_TOOLS = ['arrow', 'line', 'rect', 'ellipse']
export const COLORS = ['#EF4444', '#F59E0B', '#22C55E', '#33B6EF', '#8B5CF6', '#F1F5F9', '#0B1220']
export const STROKE_WIDTHS = [2, 4, 8]
export const FONT_SIZES = [16, 24, 36, 48]
export const ASPECT_RATIOS = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 }
]
const HISTORY_LIMIT = 100

export function createDocument(width, height) {
  return { width, height, objects: [], crop: null }
}

export function createHistory(doc) {
  return { past: [], present: doc, future: [] }
}

// Applies a change and records it so it can be undone.
export function commit(history, change) {
  const next = change(history.present)
  if (next === history.present) return history
  return { past: [...history.past, history.present].slice(-HISTORY_LIMIT), present: next, future: [] }
}

export function undo(history) {
  if (history.past.length === 0) return history
  return { past: history.past.slice(0, -1), present: history.past.at(-1), future: [history.present, ...history.future] }
}

export function redo(history) {
  if (history.future.length === 0) return history
  return { past: [...history.past, history.present], present: history.future[0], future: history.future.slice(1) }
}

let counter = 0
export function newId() {
  counter += 1
  return `obj-${Date.now().toString(36)}-${counter}`
}

export const addObject = (object) => (doc) => ({ ...doc, objects: [...doc.objects, object] })

export const updateObject = (id, patch) => (doc) => {
  if (!doc.objects.some((o) => o.id === id)) return doc
  return { ...doc, objects: doc.objects.map((o) => (o.id === id ? { ...o, ...patch } : o)) }
}

export const removeObject = (id) => (doc) => {
  if (!doc.objects.some((o) => o.id === id)) return doc
  return { ...doc, objects: doc.objects.filter((o) => o.id !== id) }
}

export const setCrop = (crop) => (doc) => ({ ...doc, crop })

// The visible area: the crop if set, else the whole image.
export function visibleArea(doc) {
  return doc.crop ?? { x: 0, y: 0, width: doc.width, height: doc.height }
}

// Builds a rectangle from a drag, optionally locked to an aspect ratio and
// kept inside the image.
export function dragRect(start, end, { ratio = null, bounds } = {}) {
  let width = end.x - start.x
  let height = end.y - start.y
  if (ratio) {
    const absW = Math.abs(width)
    const absH = Math.abs(height)
    if (absW / ratio > absH) height = Math.sign(height || 1) * (absW / ratio)
    else width = Math.sign(width || 1) * absH * ratio
  }
  let rect = {
    x: Math.min(start.x, start.x + width),
    y: Math.min(start.y, start.y + height),
    width: Math.abs(width),
    height: Math.abs(height)
  }
  if (bounds) {
    const x = Math.max(0, rect.x)
    const y = Math.max(0, rect.y)
    rect = {
      x,
      y,
      width: Math.min(rect.width - (x - rect.x), bounds.width - x),
      height: Math.min(rect.height - (y - rect.y), bounds.height - y)
    }
  }
  return {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(Math.max(0, rect.width)),
    height: Math.round(Math.max(0, rect.height))
  }
}

// Bounding box of an object, used for hit testing and selection outlines.
export function objectBounds(object, measureText) {
  if (object.type === 'text') {
    const width = measureText ? measureText(object) : object.text.length * object.fontSize * 0.6
    return { x: object.x1, y: object.y1, width, height: object.fontSize * 1.25 }
  }
  return {
    x: Math.min(object.x1, object.x2),
    y: Math.min(object.y1, object.y2),
    width: Math.abs(object.x2 - object.x1),
    height: Math.abs(object.y2 - object.y1)
  }
}

function distanceToSegment(p, a, b) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

// Topmost object under a point; tolerance is in image pixels.
export function hitTest(objects, point, tolerance, measureText) {
  for (let i = objects.length - 1; i >= 0; i -= 1) {
    const o = objects[i]
    const pad = tolerance + (o.width ?? 0) / 2
    if (o.type === 'line' || o.type === 'arrow') {
      if (distanceToSegment(point, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }) <= pad) return o
      continue
    }
    const b = objectBounds(o, measureText)
    const inside = point.x >= b.x - pad && point.x <= b.x + b.width + pad && point.y >= b.y - pad && point.y <= b.y + b.height + pad
    if (!inside) continue
    if (o.type === 'text') return o
    // Outline shapes: only the border is "hit", so you can click through the middle.
    const nearEdge =
      Math.abs(point.x - b.x) <= pad ||
      Math.abs(point.x - (b.x + b.width)) <= pad ||
      Math.abs(point.y - b.y) <= pad ||
      Math.abs(point.y - (b.y + b.height)) <= pad
    if (nearEdge) return o
  }
  return null
}

export const moveObject = (id, dx, dy) => (doc) => {
  if (!doc.objects.some((o) => o.id === id)) return doc
  return {
    ...doc,
    objects: doc.objects.map((o) =>
      o.id === id ? { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: (o.x2 ?? o.x1) + dx, y2: (o.y2 ?? o.y1) + dy } : o
    )
  }
}
