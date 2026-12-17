// Camera background effects (CAM-09): blur, built-in backgrounds and the
// user's own picture. Shared by the setup preview and the recorder so both
// draw exactly the same thing. Built-in backgrounds are painted in code, so
// they need no image files and look sharp at any size.

export const BACKGROUND_BLURS = Object.freeze({ blur: 0.03, 'blur-strong': 0.07 })

// Built-in backgrounds, in the order the picker shows them.
export const BUILT_IN_BACKGROUNDS = Object.freeze([
  { id: 'midnight', label: 'Midnight' },
  { id: 'ocean', label: 'Ocean' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'forest', label: 'Forest' },
  { id: 'aurora', label: 'Aurora' },
  { id: 'bokeh', label: 'City lights' },
  { id: 'studio', label: 'Studio' },
  { id: 'soft-light', label: 'Soft light' }
])

export const CAMERA_BACKGROUNDS = ['none', 'blur', 'blur-strong', ...BUILT_IN_BACKGROUNDS.map((b) => b.id), 'custom']

// The custom picture the user chose, as stored by the main process.
export const CUSTOM_BACKGROUND_FILE = /^custom-background\.(png|jpg|webp)$/
export const CUSTOM_BACKGROUND_MAX_BYTES = 15 * 1024 * 1024

export const isBlur = (id) => Object.hasOwn(BACKGROUND_BLURS, id)
export const isBuiltIn = (id) => BUILT_IN_BACKGROUNDS.some((b) => b.id === id)
export const needsSegmentation = (id) => CAMERA_BACKGROUNDS.includes(id) && id !== 'none'

// The image type of a picture from its first bytes, or null if it is not a PNG, JPEG or WebP.
export function imageTypeFromBytes(bytes) {
  const b = bytes
  if (!b || b.length < 12) return null
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png'
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg'
  const riff = String.fromCharCode(b[0], b[1], b[2], b[3])
  const webp = String.fromCharCode(b[8], b[9], b[10], b[11])
  if (riff === 'RIFF' && webp === 'WEBP') return 'webp'
  return null
}

export const IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }

// Draws an image so it fills the whole area without stretching (like CSS cover).
export function drawCover(ctx, image, width, height) {
  const iw = image.width || image.videoWidth
  const ih = image.height || image.videoHeight
  if (!iw || !ih) return
  const scale = Math.max(width / iw, height / ih)
  const w = iw * scale
  const h = ih * scale
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h)
}

// A small, repeatable random sequence so a background looks the same every time.
function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

function linear(ctx, w, h, stops, angle = 'diagonal') {
  const g = angle === 'vertical' ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, h)
  stops.forEach(([at, colour]) => g.addColorStop(at, colour))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

function glow(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, colour)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

function vignette(ctx, w, h, strength) {
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, `rgba(0,0,0,${strength})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

const PAINTERS = {
  midnight(ctx, w, h) {
    linear(ctx, w, h, [
      [0, '#0B1220'],
      [1, '#1C2940']
    ])
    glow(ctx, w * 0.78, h * 0.2, w * 0.55, 'rgba(51,182,239,0.28)')
    glow(ctx, w * 0.15, h * 0.95, w * 0.5, 'rgba(99,102,241,0.22)')
  },
  ocean(ctx, w, h) {
    linear(ctx, w, h, [
      [0, '#0E7490'],
      [0.55, '#0369A1'],
      [1, '#082F49']
    ])
    glow(ctx, w * 0.25, h * 0.15, w * 0.6, 'rgba(165,243,252,0.30)')
    vignette(ctx, w, h, 0.35)
  },
  sunset(ctx, w, h) {
    linear(
      ctx,
      w,
      h,
      [
        [0, '#F59E0B'],
        [0.5, '#F97316'],
        [1, '#BE185D']
      ],
      'vertical'
    )
    glow(ctx, w * 0.5, h * 0.62, w * 0.35, 'rgba(254,243,199,0.55)')
    vignette(ctx, w, h, 0.25)
  },
  forest(ctx, w, h) {
    linear(ctx, w, h, [
      [0, '#14532D'],
      [0.6, '#166534'],
      [1, '#052E16']
    ])
    glow(ctx, w * 0.7, h * 0.1, w * 0.6, 'rgba(190,242,100,0.25)')
    vignette(ctx, w, h, 0.4)
  },
  aurora(ctx, w, h) {
    ctx.fillStyle = '#060B16'
    ctx.fillRect(0, 0, w, h)
    glow(ctx, w * 0.2, h * 0.3, w * 0.55, 'rgba(34,197,94,0.35)')
    glow(ctx, w * 0.6, h * 0.15, w * 0.5, 'rgba(56,189,248,0.30)')
    glow(ctx, w * 0.85, h * 0.55, w * 0.5, 'rgba(168,85,247,0.30)')
  },
  bokeh(ctx, w, h) {
    linear(ctx, w, h, [
      [0, '#111827'],
      [1, '#1F2937']
    ])
    const random = seeded(7)
    const colours = ['rgba(251,191,36,', 'rgba(56,189,248,', 'rgba(244,114,182,', 'rgba(255,255,255,']
    for (let i = 0; i < 34; i += 1) {
      const r = (0.025 + random() * 0.07) * Math.max(w, h)
      const colour = colours[Math.floor(random() * colours.length)]
      glow(ctx, random() * w, random() * h, r, `${colour}${(0.18 + random() * 0.3).toFixed(2)})`)
    }
    vignette(ctx, w, h, 0.45)
  },
  studio(ctx, w, h) {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.4, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.8)
    g.addColorStop(0, '#6B7280')
    g.addColorStop(0.6, '#374151')
    g.addColorStop(1, '#111827')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  },
  'soft-light'(ctx, w, h) {
    linear(ctx, w, h, [
      [0, '#FDF6EC'],
      [1, '#E7DCCB']
    ])
    glow(ctx, w * 0.8, h * 0.15, w * 0.6, 'rgba(255,255,255,0.8)')
    glow(ctx, w * 0.1, h * 0.9, w * 0.5, 'rgba(214,190,160,0.45)')
  }
}

// Paints a built-in background over the whole canvas area. Returns false for an unknown id.
export function paintBuiltIn(ctx, id, width, height) {
  const painter = PAINTERS[id]
  if (!painter) return false
  ctx.save()
  painter(ctx, width, height)
  ctx.restore()
  return true
}
