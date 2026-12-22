// Pure helpers for the color picker (CLR-01), shared by main and renderer.

const channel = (value) => Math.min(255, Math.max(0, Math.round(value))).toString(16).padStart(2, '0')

// "#33B6EF"
export function rgbToHex(r, g, b) {
  return `#${channel(r)}${channel(g)}${channel(b)}`.toUpperCase()
}

// A hex color from another source in the same form, or null.
export function normaliseHex(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toUpperCase() : null
}

// The image pixel under a point in a window that shows the whole image.
export function pointToPixel(point, view, image) {
  const at = (value, viewSize, imageSize) => Math.min(imageSize - 1, Math.max(0, Math.floor((value * imageSize) / viewSize)))
  return { x: at(point.x, view.width, image.width), y: at(point.y, view.height, image.height) }
}

export function isPixelIn(pixel, image) {
  return Number.isInteger(pixel?.x) && Number.isInteger(pixel?.y) && pixel.x >= 0 && pixel.y >= 0 && pixel.x < image.width && pixel.y < image.height
}
