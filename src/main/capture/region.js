import { BrowserWindow, screen } from 'electron'
import { join } from 'node:path'
import { selectionToPixels } from '@shared/capture.js'
import { isPixelIn, rgbToHex } from '@shared/color.js'
import { addCapture, getCapture, removeCapture } from './store.js'
import { captureDisplay } from './screenshot.js'

// Region capture: freeze every display, show a full-screen overlay on each,
// and let the user drag (and adjust) a rectangle on one of them.

const overlays = new Map() // webContents.id -> { win, displayId, captureId, scaleFactor }
let pending = null // { resolve, mode }

export function isRegionCaptureActive() {
  return Boolean(pending)
}

export function isOverlaySender(webContents) {
  return overlays.has(webContents.id)
}

export function getOverlayContext(webContents) {
  const overlay = overlays.get(webContents.id)
  if (!overlay) return null
  const capture = getCapture(overlay.captureId)
  if (!capture) return null
  const size = capture.image.getSize()
  if (pending?.mode === 'color') {
    const { bounds } = screen.getAllDisplays().find((d) => d.id === overlay.displayId) ?? {}
    const point = screen.getCursorScreenPoint()
    const inside = bounds && point.x >= bounds.x && point.y >= bounds.y && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height
    return {
      // Lossless, so the magnifier shows the exact colors.
      preview: new Uint8Array(capture.image.toPNG()),
      cursor: inside ? { x: point.x - bounds.x, y: point.y - bounds.y } : null
    }
  }
  return {
    // JPEG keeps the frozen preview quick to load; the crop uses the full-quality original.
    preview: new Uint8Array(capture.image.toJPEG(90)),
    imageWidth: size.width,
    imageHeight: size.height,
    scaleFactor: overlay.scaleFactor
  }
}

function closeAll() {
  for (const { win, captureId } of overlays.values()) {
    removeCapture(captureId)
    if (!win.isDestroyed()) win.destroy()
  }
  overlays.clear()
}

function finish(result) {
  const done = pending
  pending = null
  closeAll()
  done?.resolve(result)
}

export function confirmRegion(webContents, selection) {
  const overlay = overlays.get(webContents.id)
  const capture = overlay && getCapture(overlay.captureId)
  if (!capture) return finish({ canceled: true })
  const { width, height } = capture.image.getSize()
  // The preview is drawn at window size, so DIP x image/window ratio gives pixels.
  const scale = width / overlay.win.getContentBounds().width
  const rect = selectionToPixels(selection, scale, width, height)
  if (!rect) return finish({ canceled: true })
  if (pending?.mode === 'record') {
    // Recording only needs where the region is; the frozen image is not kept.
    return finish({ canceled: false, displayId: overlay.displayId, rect, imageWidth: width, imageHeight: height })
  }
  const image = capture.image.crop(rect)
  const id = addCapture(image, { kind: 'region' })
  finish({ canceled: false, captureId: id })
}

// Mode 'color': reads one pixel from the full-quality original.
export function pickPixel(webContents, pixel) {
  const overlay = overlays.get(webContents.id)
  const capture = overlay && getCapture(overlay.captureId)
  if (pending?.mode !== 'color' || !capture || !isPixelIn(pixel, capture.image.getSize())) return finish({ canceled: true })
  const [b, g, r] = capture.image.crop({ x: pixel.x, y: pixel.y, width: 1, height: 1 }).toBitmap()
  finish({ canceled: false, hex: rgbToHex(r, g, b) })
}

export function cancelRegion() {
  finish({ canceled: true })
}

async function openOverlay(display, captureId, { preloadPath, loadPage, mode }) {
  const win = new BrowserWindow({
    x: display.bounds.x,
    y: display.bounds.y,
    width: display.bounds.width,
    height: display.bounds.height,
    frame: false,
    show: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    enableLargerThanScreen: true,
    backgroundColor: '#000000',
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  win.setAlwaysOnTop(true, 'screen-saver')
  if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  overlays.set(win.webContents.id, { win, displayId: display.id, captureId, scaleFactor: display.scaleFactor })
  win.on('closed', () => {
    // Closing one overlay (for example with the keyboard) cancels the whole region capture.
    if (pending) finish({ canceled: true })
  })
  await loadPage(win, mode === 'color' ? 'picker' : 'overlay')
  win.setBounds(display.bounds)
  win.show()
  return win
}

// Resolves with { canceled } or { canceled: false, captureId }.
// With mode 'record' it resolves with { canceled: false, displayId, rect, imageWidth, imageHeight }
// (rect in display pixels) instead of cropping a screenshot, and with mode 'color' with
// { canceled: false, hex }.
export async function startRegionCapture(options) {
  if (pending) cancelRegion()
  const displays = screen.getAllDisplays()
  const frozen = []
  for (const display of displays) {
    const { image } = await captureDisplay(display.id)
    frozen.push({ display, captureId: addCapture(image, { kind: 'frozen' }) })
  }
  const result = new Promise((resolve) => {
    pending = { resolve, mode: options.mode ?? 'screenshot' }
  })
  const cursorDisplay = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  for (const { display, captureId } of frozen) {
    const win = await openOverlay(display, captureId, options)
    if (display.id === cursorDisplay.id) win.focus()
  }
  return result
}

export const overlayPreloadPath = () => join(import.meta.dirname, '../preload/overlay.cjs')
