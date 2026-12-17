// Geometry for the region selector. Rectangles are { x, y, width, height }
// in window coordinates with positive width and height.

export const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
export const MIN_SIZE = 4

export function fromPoints(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y)
  }
}

export function clampRect(rect, bounds) {
  const width = Math.min(rect.width, bounds.width)
  const height = Math.min(rect.height, bounds.height)
  return {
    x: Math.min(Math.max(0, rect.x), bounds.width - width),
    y: Math.min(Math.max(0, rect.y), bounds.height - height),
    width,
    height
  }
}

export function moveRect(rect, dx, dy, bounds) {
  return clampRect({ ...rect, x: rect.x + dx, y: rect.y + dy }, bounds)
}

// Drags one edge or corner; the opposite edge stays put. Dragging past the
// opposite edge flips the rectangle instead of producing a negative size.
export function resizeRect(rect, handle, point, bounds) {
  let left = rect.x
  let top = rect.y
  let right = rect.x + rect.width
  let bottom = rect.y + rect.height
  const px = Math.min(Math.max(0, point.x), bounds.width)
  const py = Math.min(Math.max(0, point.y), bounds.height)
  if (handle.includes('w')) left = px
  if (handle.includes('e')) right = px
  if (handle.includes('n')) top = py
  if (handle.includes('s')) bottom = py
  return fromPoints({ x: left, y: top }, { x: right, y: bottom })
}

export function isUsable(rect) {
  return Boolean(rect) && rect.width >= MIN_SIZE && rect.height >= MIN_SIZE
}

export function handlePosition(rect, handle) {
  const cx = rect.x + rect.width / 2
  const cy = rect.y + rect.height / 2
  const x = handle.includes('w') ? rect.x : handle.includes('e') ? rect.x + rect.width : cx
  const y = handle.includes('n') ? rect.y : handle.includes('s') ? rect.y + rect.height : cy
  return { x, y }
}

export const HANDLE_CURSORS = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize'
}
