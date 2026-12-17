// Drawing on the screen while recording (ANN-01 to ANN-06). Objects are in the
// annotation overlay's coordinates (display points) and are drawn by the
// overlay and, independently, into the recording by the recorder.

export const ANNOTATION_TOOLS = ['pen', 'highlight', 'arrow', 'rect', 'ellipse', 'text']
export const ANNOTATION_COLORS = ['#EF4444', '#F59E0B', '#22C55E', '#33B6EF', '#F1F5F9']
export const ANNOTATION_WIDTHS = { pen: 4, highlight: 22, arrow: 5, rect: 4, ellipse: 4 }
export const ANNOTATION_FONT_SIZE = 28

const MAX_OBJECTS = 2000
const MAX_POINTS = 5000
const MAX_TEXT = 500

const finite = (v) => Number.isFinite(v) && Math.abs(v) < 1e6

// Keeps only well-formed objects; anything else from the overlay is dropped.
export function sanitizeAnnotations(objects) {
  if (!Array.isArray(objects)) return []
  const clean = []
  for (const o of objects.slice(0, MAX_OBJECTS)) {
    if (!o || typeof o !== 'object' || !ANNOTATION_TOOLS.includes(o.type) || !ANNOTATION_COLORS.includes(o.color)) continue
    const width = finite(o.width) ? Math.min(Math.max(o.width, 1), 60) : 4
    if (o.type === 'pen' || o.type === 'highlight') {
      if (!Array.isArray(o.points)) continue
      const points = o.points.slice(0, MAX_POINTS).filter((p) => Array.isArray(p) && finite(p[0]) && finite(p[1])).map((p) => [p[0], p[1]])
      if (points.length > 0) clean.push({ type: o.type, color: o.color, width, points })
    } else if (o.type === 'text') {
      if (typeof o.text !== 'string' || !finite(o.x1) || !finite(o.y1)) continue
      const text = o.text.slice(0, MAX_TEXT)
      if (text.trim()) clean.push({ type: 'text', color: o.color, text, x1: o.x1, y1: o.y1, fontSize: ANNOTATION_FONT_SIZE })
    } else if ([o.x1, o.y1, o.x2, o.y2].every(finite)) {
      clean.push({ type: o.type, color: o.color, width, x1: o.x1, y1: o.y1, x2: o.x2, y2: o.y2 })
    }
  }
  return clean
}

// Drops points closer than minDistance to the previous one, to keep strokes small.
export function addPoint(points, point, minDistance = 1.5) {
  const last = points.at(-1)
  if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < minDistance) return points
  return [...points, point]
}
