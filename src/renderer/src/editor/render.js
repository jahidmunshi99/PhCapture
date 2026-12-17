import { objectBounds, visibleArea } from './model.js'

export function textFont(object) {
  return `600 ${object.fontSize}px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`
}

export function measureTextWith(ctx) {
  return (object) => {
    ctx.save()
    ctx.font = textFont(object)
    const width = ctx.measureText(object.text).width
    ctx.restore()
    return width
  }
}

function drawArrowHead(ctx, o) {
  const angle = Math.atan2(o.y2 - o.y1, o.x2 - o.x1)
  const size = Math.max(10, o.width * 4)
  ctx.beginPath()
  ctx.moveTo(o.x2, o.y2)
  ctx.lineTo(o.x2 - size * Math.cos(angle - Math.PI / 7), o.y2 - size * Math.sin(angle - Math.PI / 7))
  ctx.lineTo(o.x2 - size * Math.cos(angle + Math.PI / 7), o.y2 - size * Math.sin(angle + Math.PI / 7))
  ctx.closePath()
  ctx.fill()
}

export function drawObject(ctx, o) {
  ctx.save()
  ctx.strokeStyle = o.color
  ctx.fillStyle = o.color
  ctx.lineWidth = o.width ?? 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  switch (o.type) {
    case 'line':
    case 'arrow': {
      const angle = Math.atan2(o.y2 - o.y1, o.x2 - o.x1)
      // Stop the shaft short of the tip so the head stays sharp.
      const inset = o.type === 'arrow' ? Math.max(10, o.width * 4) * 0.7 : 0
      ctx.beginPath()
      ctx.moveTo(o.x1, o.y1)
      ctx.lineTo(o.x2 - inset * Math.cos(angle), o.y2 - inset * Math.sin(angle))
      ctx.stroke()
      if (o.type === 'arrow') drawArrowHead(ctx, o)
      break
    }
    case 'rect': {
      const b = objectBounds(o)
      ctx.strokeRect(b.x, b.y, b.width, b.height)
      break
    }
    case 'ellipse': {
      const b = objectBounds(o)
      ctx.beginPath()
      ctx.ellipse(b.x + b.width / 2, b.y + b.height / 2, b.width / 2, b.height / 2, 0, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'pen':
    case 'highlight': {
      // Freehand strokes (recording annotations). The highlighter is wide and see-through.
      const points = o.points ?? []
      if (points.length === 0) break
      if (o.type === 'highlight') ctx.globalAlpha = 0.35
      ctx.beginPath()
      ctx.moveTo(points[0][0], points[0][1])
      if (points.length === 1) ctx.lineTo(points[0][0] + 0.01, points[0][1])
      for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1])
      ctx.stroke()
      break
    }
    case 'text':
      ctx.font = textFont(o)
      ctx.textBaseline = 'top'
      ctx.fillText(o.text, o.x1, o.y1)
      break
    default:
      break
  }
  ctx.restore()
}

// Draws the image and every object, in image coordinates.
export function drawDocument(ctx, image, doc) {
  ctx.drawImage(image, 0, 0)
  doc.objects.forEach((o) => drawObject(ctx, o))
}

// Renders the final picture at full resolution, cropped, as PNG or JPEG bytes.
export async function exportImage(image, doc, format, createCanvas = defaultCanvas) {
  const area = visibleArea(doc)
  const canvas = createCanvas(area.width, area.height)
  const ctx = canvas.getContext('2d')
  if (format === 'jpeg') {
    // JPEG has no transparency; use white under any transparent pixels.
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, area.width, area.height)
  }
  ctx.translate(-area.x, -area.y)
  drawDocument(ctx, image, doc)
  const blob = await canvasToBlob(canvas, format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92)
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: area.width, height: area.height }
}

function defaultCanvas(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function canvasToBlob(canvas, type, quality) {
  if (canvas.convertToBlob) return canvas.convertToBlob({ type, quality })
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export failed'))), type, quality)
  )
}
