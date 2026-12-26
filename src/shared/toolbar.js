// The capture bar: a small always-on-top bar on the desktop (TB-01).

export const TOOLBAR_SIZE = Object.freeze({ width: 304, height: 48 })
const EDGE_GAP = 16

// What the bar may ask the main process to do.
export const TOOLBAR_ACTIONS = Object.freeze([
  'screenshotFullScreen',
  'screenshotWindow',
  'screenshotRegion',
  'recordToggle',
  'pickColor',
  'open', // the main window, on Home
  'close'
])

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))

// Where the bar goes: where the user left it, kept fully on a connected display.
// Without a usable position it starts in the top right corner of the main display.
// workAreas: the work area of each connected display, main display first.
export function placeToolbar(saved, workAreas, size = TOOLBAR_SIZE) {
  const usable = Number.isFinite(saved?.x) && Number.isFinite(saved?.y)
  const area =
    usable &&
    workAreas.find((a) => saved.x < a.x + a.width && saved.x + size.width > a.x && saved.y < a.y + a.height && saved.y + size.height > a.y)
  if (!area) {
    const main = workAreas[0]
    return { x: Math.round(main.x + main.width - size.width - EDGE_GAP), y: Math.round(main.y + EDGE_GAP) }
  }
  return {
    x: Math.round(clamp(saved.x, area.x, area.x + area.width - size.width)),
    y: Math.round(clamp(saved.y, area.y, area.y + area.height - size.height))
  }
}
