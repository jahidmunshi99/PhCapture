// Keeps the main window where the user left it, but never off-screen
// (for example after unplugging a second monitor).

export const DEFAULT_BOUNDS = { width: 1280, height: 800 }
export const MIN_SIZE = { width: 960, height: 640 }

function intersects(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
}

function clampSize(width, height, area) {
  if (!area) return { width, height }
  return {
    width: Math.max(Math.min(MIN_SIZE.width, area.width), Math.min(width, area.width)),
    height: Math.max(Math.min(MIN_SIZE.height, area.height), Math.min(height, area.height))
  }
}

// workAreas: the work area of each connected display, primary first.
// The window is never larger than the display it opens on, so small screens
// (for example 1024 x 768) still show the whole window.
export function restoreBounds(saved, workAreas) {
  const primary = workAreas[0]
  if (!saved || typeof saved !== 'object') return clampSize(DEFAULT_BOUNDS.width, DEFAULT_BOUNDS.height, primary)
  const wanted = {
    width: Math.max(MIN_SIZE.width, Number(saved.width) || DEFAULT_BOUNDS.width),
    height: Math.max(MIN_SIZE.height, Number(saved.height) || DEFAULT_BOUNDS.height)
  }
  if (!Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return clampSize(wanted.width, wanted.height, primary)
  // Require a reasonable part of the title bar to be visible on some display.
  const titleBar = { x: saved.x + 40, y: saved.y, width: Math.max(1, wanted.width - 80), height: 40 }
  const area = workAreas.find((candidate) => intersects(titleBar, candidate))
  if (!area) return clampSize(wanted.width, wanted.height, primary)
  return { x: saved.x, y: saved.y, ...clampSize(wanted.width, wanted.height, area) }
}
