// Pure helpers for screenshots, shared by main and renderer.

export const IMAGE_FORMATS = ['png', 'jpeg']

function pad(value) {
  return String(value).padStart(2, '0')
}

// "Screenshot 2026-12-16 at 09.05.07.png"
export function screenshotFileName(format, date = new Date()) {
  const ext = format === 'jpeg' ? 'jpg' : 'png'
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}.${pad(date.getMinutes())}.${pad(date.getSeconds())}`
  return `Screenshot ${day} at ${time}.${ext}`
}

// "name.png" -> "name (2).png" when the first name is taken.
export function numberedFileName(fileName, attempt) {
  if (attempt <= 1) return fileName
  const dot = fileName.lastIndexOf('.')
  return `${fileName.slice(0, dot)} (${attempt})${fileName.slice(dot)}`
}

// Checks the first bytes so only real PNG or JPEG data is ever written.
export function detectImageFormat(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 8) return null
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (png.every((value, index) => bytes[index] === value)) return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg'
  return null
}

// Converts a selection in window (DIP) coordinates to image pixels and keeps
// it inside the image. Returns null for an empty selection.
export function selectionToPixels(selection, scale, imageWidth, imageHeight) {
  if (!selection) return null
  const left = Math.max(0, Math.round(Math.min(selection.x, selection.x + selection.width) * scale))
  const top = Math.max(0, Math.round(Math.min(selection.y, selection.y + selection.height) * scale))
  const right = Math.min(imageWidth, Math.round(Math.max(selection.x, selection.x + selection.width) * scale))
  const bottom = Math.min(imageHeight, Math.round(Math.max(selection.y, selection.y + selection.height) * scale))
  const width = right - left
  const height = bottom - top
  if (width < 1 || height < 1) return null
  return { x: left, y: top, width, height }
}

export function displayLabel(display, index) {
  const pixels = `${Math.round(display.bounds.width * display.scaleFactor)} × ${Math.round(display.bounds.height * display.scaleFactor)}`
  return `${display.label || `Display ${index + 1}`}${display.primary ? ' (main)' : ''} · ${pixels}`
}
