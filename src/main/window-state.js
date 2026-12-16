// Keeps the main window where the user left it, but never off-screen
// (for example after unplugging a second monitor).

export const DEFAULT_BOUNDS = { width: 1280, height: 800 }
export const MIN_SIZE = { width: 960, height: 640 }

function intersects(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

// workAreas: the work area of each connected display.
export function restoreBounds(saved, workAreas) {
  if (!saved || typeof saved !== 'object') return { ...DEFAULT_BOUNDS }
  const width = Math.max(MIN_SIZE.width, Number(saved.width) || DEFAULT_BOUNDS.width)
  const height = Math.max(MIN_SIZE.height, Number(saved.height) || DEFAULT_BOUNDS.height)
  if (!Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return { width, height }
  const bounds = { x: saved.x, y: saved.y, width, height }
  // Require a reasonable part of the title bar to be visible on some display.
  const titleBar = { x: bounds.x + 40, y: bounds.y, width: Math.max(1, width - 80), height: 40 }
  const visible = workAreas.some((area) => intersects(titleBar, area))
  return visible ? bounds : { width, height }
}
