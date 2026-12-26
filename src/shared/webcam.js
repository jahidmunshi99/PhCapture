// Webcam overlay layout, shared by the setup preview and the recorder so the
// preview matches the recording exactly (CAM-03 to CAM-08).

export const WEBCAM_SHAPES = ['circle', 'rounded', 'square']
export const WEBCAM_ANCHORS = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'custom']
export const WEBCAM_BORDER_COLORS = ['#FFFFFF', '#33B6EF', '#EF4444', '#22C55E', '#F59E0B', '#0B1220']

// Size is the overlay's side as a fraction of the output's shorter side.
export const WEBCAM_SIZE = Object.freeze({ min: 0.12, max: 0.45, default: 0.24 })
// Safe margin from the output edge, as a fraction of the shorter side.
export const WEBCAM_MARGIN = 0.03

export const DEFAULT_WEBCAM = Object.freeze({
  shape: 'circle',
  anchor: 'bottom-right',
  x: 0.85,
  y: 0.8,
  size: WEBCAM_SIZE.default,
  border: true,
  borderColor: '#FFFFFF',
  mirror: true
})

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

// The overlay square in output pixels: { x, y, size } (top-left corner and side).
export function webcamRect(layout, outputWidth, outputHeight) {
  const short = Math.min(outputWidth, outputHeight)
  const size = Math.round(clamp(Number(layout.size) || WEBCAM_SIZE.default, WEBCAM_SIZE.min, WEBCAM_SIZE.max) * short)
  const margin = Math.round(WEBCAM_MARGIN * short)
  const maxX = outputWidth - margin - size
  const maxY = outputHeight - margin - size
  let x
  let y
  switch (layout.anchor) {
    case 'top-left':
      ;[x, y] = [margin, margin]
      break
    case 'top-right':
      ;[x, y] = [maxX, margin]
      break
    case 'bottom-left':
      ;[x, y] = [margin, maxY]
      break
    case 'custom':
      // x and y are the centre as fractions of the output, kept inside the margins.
      x = Math.round(clamp(Number(layout.x) * outputWidth - size / 2, margin, maxX))
      y = Math.round(clamp(Number(layout.y) * outputHeight - size / 2, margin, maxY))
      break
    default:
      ;[x, y] = [maxX, maxY]
  }
  return { x, y, size }
}

// The centre of a dragged overlay as output fractions (for anchor 'custom').
export function centreFromDrag(left, top, size, outputWidth, outputHeight) {
  return {
    x: clamp((left + size / 2) / outputWidth, 0, 1),
    y: clamp((top + size / 2) / outputHeight, 0, 1)
  }
}

// The centred square of a camera frame, so the face is not stretched.
export function cameraSquare(frameWidth, frameHeight) {
  const side = Math.min(frameWidth, frameHeight)
  return { x: Math.round((frameWidth - side) / 2), y: Math.round((frameHeight - side) / 2), side }
}

// Adds the overlay's outline to the canvas path: a true circle, a rounded square or a square.
export function shapePath(ctx, shape, x, y, size) {
  ctx.beginPath()
  if (shape === 'circle') {
    ctx.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2)
  } else if (shape === 'rounded') {
    const r = size * 0.18
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + size, y, x + size, y + size, r)
    ctx.arcTo(x + size, y + size, x, y + size, r)
    ctx.arcTo(x, y + size, x, y, r)
    ctx.arcTo(x, y, x + size, y, r)
    ctx.closePath()
  } else {
    ctx.rect(x, y, size, size)
  }
}

// Draws the camera into its shape with a real clip (alpha mask), then the
// optional border and a soft shadow. Used by the recorder and the preview.
export function drawWebcam(ctx, source, frameWidth, frameHeight, layout, outputWidth, outputHeight) {
  if (!frameWidth || !frameHeight) return
  const { x, y, size } = webcamRect(layout, outputWidth, outputHeight)
  ctx.save()
  // Shadow first, under the camera image.
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = Math.round(size * 0.06)
  ctx.shadowOffsetY = Math.round(size * 0.015)
  shapePath(ctx, layout.shape, x, y, size)
  ctx.fillStyle = '#000000'
  ctx.fill()
  ctx.restore()

  drawCamera(ctx, source, frameWidth, frameHeight, layout, { x, y, size })
}

// The camera cut to its shape, with the border. Nothing is painted outside the shape.
function drawCamera(ctx, source, frameWidth, frameHeight, layout, { x, y, size }) {
  const crop = cameraSquare(frameWidth, frameHeight)
  const borderWidth = layout.border ? Math.max(2, Math.round(size * 0.025)) : 0
  ctx.save()
  shapePath(ctx, layout.shape, x, y, size)
  ctx.clip()
  if (layout.mirror) {
    ctx.translate(x + size, y)
    ctx.scale(-1, 1)
    ctx.drawImage(source, crop.x, crop.y, crop.side, crop.side, 0, 0, size, size)
  } else {
    ctx.drawImage(source, crop.x, crop.y, crop.side, crop.side, x, y, size, size)
  }
  ctx.restore()

  if (borderWidth > 0) {
    ctx.save()
    shapePath(ctx, layout.shape, x + borderWidth / 2, y + borderWidth / 2, size - borderWidth)
    ctx.strokeStyle = layout.borderColor
    ctx.lineWidth = borderWidth
    ctx.stroke()
    ctx.restore()
  }
}

// Webcam settings from the settings file, as a layout object.
export function layoutFromSettings(settings) {
  return {
    shape: settings.webcamShape,
    anchor: settings.webcamAnchor,
    x: settings.webcamX,
    y: settings.webcamY,
    size: settings.webcamSize,
    border: settings.webcamBorder,
    borderColor: settings.webcamBorderColor,
    mirror: settings.webcamMirror
  }
}

export function validateWebcamLayout(layout) {
  if (!layout || typeof layout !== 'object') return false
  return (
    WEBCAM_SHAPES.includes(layout.shape) &&
    WEBCAM_ANCHORS.includes(layout.anchor) &&
    Number.isFinite(layout.x) &&
    layout.x >= 0 &&
    layout.x <= 1 &&
    Number.isFinite(layout.y) &&
    layout.y >= 0 &&
    layout.y <= 1 &&
    Number.isFinite(layout.size) &&
    layout.size >= WEBCAM_SIZE.min &&
    layout.size <= WEBCAM_SIZE.max &&
    typeof layout.border === 'boolean' &&
    WEBCAM_BORDER_COLORS.includes(layout.borderColor) &&
    typeof layout.mirror === 'boolean'
  )
}

// Where the on-screen camera preview goes while recording: the same square as
// the webcam in the recording, mapped onto the recorded area of the screen
// (display or region bounds, in screen points). Kept at least minSize points.
export function previewRect(layout, area, minSize = 96) {
  const rect = webcamRect(layout, area.width, area.height)
  const size = Math.min(Math.max(rect.size, minSize), Math.min(area.width, area.height))
  const grow = (size - rect.size) / 2
  return {
    x: Math.round(area.x + Math.min(Math.max(rect.x - grow, 0), area.width - size)),
    y: Math.round(area.y + Math.min(Math.max(rect.y - grow, 0), area.height - size)),
    size: Math.round(size)
  }
}

// Draws the on-screen preview so it looks like the webcam in the recording. The
// canvas is a transparent square of the given size; only the shape is painted.
export function drawPreview(ctx, source, frameWidth, frameHeight, layout, size) {
  ctx.clearRect(0, 0, size, size)
  if (!frameWidth || !frameHeight) return
  drawCamera(ctx, source, frameWidth, frameHeight, layout, { x: 0, y: 0, size })
}
