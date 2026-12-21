import { describe, expect, it } from 'vitest'
import { cameraSquare, centreFromDrag, DEFAULT_WEBCAM, previewRect, previewStyle, validateWebcamLayout, webcamRect } from './webcam.js'

describe('webcamRect', () => {
  it('places the corner presets inside the safe margin', () => {
    const layout = { ...DEFAULT_WEBCAM, size: 0.25 }
    // 1920 x 1080: size 270, margin 32
    expect(webcamRect({ ...layout, anchor: 'bottom-right' }, 1920, 1080)).toEqual({ x: 1618, y: 778, size: 270 })
    expect(webcamRect({ ...layout, anchor: 'top-left' }, 1920, 1080)).toEqual({ x: 32, y: 32, size: 270 })
    expect(webcamRect({ ...layout, anchor: 'top-right' }, 1920, 1080)).toEqual({ x: 1618, y: 32, size: 270 })
    expect(webcamRect({ ...layout, anchor: 'bottom-left' }, 1920, 1080)).toEqual({ x: 32, y: 778, size: 270 })
  })

  it('keeps a dragged position inside the output and limits the size', () => {
    const r = webcamRect({ ...DEFAULT_WEBCAM, anchor: 'custom', x: 1, y: 0, size: 0.9 }, 1000, 500)
    expect(r.size).toBe(225) // capped at 45% of the shorter side
    expect(r.x + r.size).toBeLessThanOrEqual(1000 - 15)
    expect(r.y).toBeGreaterThanOrEqual(15)
  })

  it('turns a drag into a centre position and back', () => {
    const centre = centreFromDrag(400, 100, 200, 1000, 500)
    expect(centre).toEqual({ x: 0.5, y: 0.4 })
    expect(webcamRect({ ...DEFAULT_WEBCAM, anchor: 'custom', ...centre, size: 0.4 }, 1000, 500)).toEqual({ x: 400, y: 100, size: 200 })
  })
})

describe('camera framing and validation', () => {
  it('uses the centred square of the camera frame', () => {
    expect(cameraSquare(1280, 720)).toEqual({ x: 280, y: 0, side: 720 })
  })
  it('accepts the defaults and refuses bad layouts', () => {
    expect(validateWebcamLayout(DEFAULT_WEBCAM)).toBe(true)
    expect(validateWebcamLayout({ ...DEFAULT_WEBCAM, shape: 'star' })).toBe(false)
    expect(validateWebcamLayout({ ...DEFAULT_WEBCAM, size: 2 })).toBe(false)
    expect(validateWebcamLayout({ ...DEFAULT_WEBCAM, borderColor: '#123456' })).toBe(false)
  })
})

describe('on-screen camera preview', () => {
  it('sits where the webcam is drawn in the recording, in screen points', () => {
    const area = { x: 100, y: 50, width: 1920, height: 1080 }
    const rect = webcamRect(DEFAULT_WEBCAM, 1920, 1080)
    expect(previewRect(DEFAULT_WEBCAM, area)).toEqual({ x: 100 + rect.x, y: 50 + rect.y, size: rect.size })
  })

  it('keeps a usable size inside small regions', () => {
    const area = { x: 0, y: 0, width: 300, height: 200 }
    const rect = previewRect({ ...DEFAULT_WEBCAM, size: 0.12 }, area)
    expect(rect.size).toBe(96)
    expect(rect.x + rect.size).toBeLessThanOrEqual(300)
    expect(rect.y + rect.size).toBeLessThanOrEqual(200)
  })

  it('matches shape, border and mirroring', () => {
    expect(previewStyle(DEFAULT_WEBCAM, 200)).toEqual({ borderRadius: '50%', border: '5px solid #FFFFFF', transform: 'scaleX(-1)' })
    expect(previewStyle({ ...DEFAULT_WEBCAM, shape: 'square', border: false, mirror: false }, 200)).toEqual({
      borderRadius: '0',
      border: 'none',
      transform: 'none'
    })
  })
})
