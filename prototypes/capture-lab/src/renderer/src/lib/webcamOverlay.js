// Geometry and drawing for the circular webcam overlay.

export const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right']

// sizeRatio is the circle diameter as a share of the output height.
export function computeOverlayRect(width, height, { corner = 'bottom-right', sizeRatio = 0.25, margin = 24 } = {}) {
  const ratio = Math.min(0.5, Math.max(0.1, sizeRatio))
  const size = Math.round(height * ratio)
  const left = corner.endsWith('left')
  const top = corner.startsWith('top')
  return {
    x: left ? margin : width - margin - size,
    y: top ? margin : height - margin - size,
    size
  }
}

// Center-crops the source to a square so the face is not stretched.
export function squareCrop(sourceWidth, sourceHeight) {
  const side = Math.min(sourceWidth, sourceHeight)
  return { sx: (sourceWidth - side) / 2, sy: (sourceHeight - side) / 2, side }
}

export function drawCircularOverlay(ctx, video, rect, { borderWidth = 4, borderColor = '#F1F5F9' } = {}) {
  if (!video.videoWidth) return
  const { sx, sy, side } = squareCrop(video.videoWidth, video.videoHeight)
  const radius = rect.size / 2
  const cx = rect.x + radius
  const cy = rect.y + radius

  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.closePath()
  ctx.clip() // A true alpha mask, not a border drawn over a square.
  ctx.drawImage(video, sx, sy, side, side, rect.x, rect.y, rect.size, rect.size)
  ctx.restore()

  if (borderWidth > 0) {
    ctx.beginPath()
    ctx.arc(cx, cy, radius - borderWidth / 2, 0, Math.PI * 2)
    ctx.lineWidth = borderWidth
    ctx.strokeStyle = borderColor
    ctx.stroke()
  }
}
