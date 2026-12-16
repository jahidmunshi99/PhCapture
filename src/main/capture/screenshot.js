import { desktopCapturer, screen } from 'electron'
import { displayLabel } from '@shared/capture.js'

export function listDisplays() {
  const primaryId = screen.getPrimaryDisplay().id
  return screen.getAllDisplays().map((display, index) => {
    const info = {
      id: display.id,
      label: display.label,
      primary: display.id === primaryId,
      bounds: display.bounds,
      scaleFactor: display.scaleFactor
    }
    return { ...info, name: displayLabel(info, index) }
  })
}

function physicalSize(display) {
  return {
    width: Math.round(display.bounds.width * display.scaleFactor),
    height: Math.round(display.bounds.height * display.scaleFactor)
  }
}

function largestPhysicalSize() {
  return screen.getAllDisplays().reduce(
    (size, display) => {
      const s = physicalSize(display)
      return { width: Math.max(size.width, s.width), height: Math.max(size.height, s.height) }
    },
    { width: 0, height: 0 }
  )
}

// Captures one display at its native resolution.
export async function captureDisplay(displayId) {
  const displays = screen.getAllDisplays()
  const index = displays.findIndex((d) => d.id === displayId)
  if (index === -1) throw new CaptureError('DISPLAY_GONE', 'That display is no longer connected.')
  const display = displays[index]
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: physicalSize(display) })
  // Some systems leave display_id empty; fall back to the same order as screen.getAllDisplays().
  const source = sources.find((s) => s.display_id === String(display.id)) ?? (sources.length === displays.length ? sources[index] : null)
  if (!source || source.thumbnail.isEmpty()) throw permissionError()
  return { image: source.thumbnail, display }
}

export async function listWindows(excludeSourceIds = []) {
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 320, height: 200 } })
  return sources
    .filter((s) => !excludeSourceIds.includes(s.id) && s.name)
    .map((s) => ({ id: s.id, name: s.name, thumbnail: s.thumbnail.isEmpty() ? null : s.thumbnail.toDataURL() }))
}

// Window images come back scaled to fit inside the requested size, so ask for
// the largest display's resolution to keep normal windows at full detail.
export async function captureWindow(sourceId) {
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: largestPhysicalSize() })
  const source = sources.find((s) => s.id === sourceId)
  if (!source) throw new CaptureError('WINDOW_GONE', 'That window was closed or can no longer be captured.')
  if (source.thumbnail.isEmpty()) throw permissionError()
  return { image: source.thumbnail, name: source.name }
}

// The desktopCapturer source for a display (by display id) or a window (by source id),
// used to grant getDisplayMedia() in the recorder.
export async function findCaptureSource(kind, id) {
  if (kind === 'window') {
    const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })
    const source = sources.find((s) => s.id === id)
    if (!source) throw new CaptureError('WINDOW_GONE', 'That window was closed or can no longer be recorded.')
    return { source, display: null }
  }
  const displays = screen.getAllDisplays()
  const index = displays.findIndex((d) => String(d.id) === String(id))
  if (index === -1) throw new CaptureError('DISPLAY_GONE', 'That display is no longer connected.')
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
  const source = sources.find((s) => s.display_id === String(displays[index].id)) ?? (sources.length === displays.length ? sources[index] : null)
  if (!source) throw permissionError()
  return { source, display: displays[index] }
}

export class CaptureError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

function permissionError() {
  return new CaptureError(
    'NO_IMAGE',
    process.platform === 'darwin'
      ? 'macOS did not return an image. Allow Screen Recording for PhCapture in System Settings › Privacy & Security, then quit and reopen PhCapture.'
      : 'The system did not return an image for this capture.'
  )
}
