import { describe, expect, it, vi } from 'vitest'
import { BUILT_IN_BACKGROUNDS, CAMERA_BACKGROUNDS, CUSTOM_BACKGROUND_FILE, drawCover, imageTypeFromBytes, needsSegmentation, paintBuiltIn } from './cameraBackground.js'

const bytes = (...values) => Uint8Array.from([...values, ...new Array(12).fill(0)])

describe('camera backgrounds', () => {
  it('has blur, at least six built-in backgrounds and a custom picture', () => {
    expect(CAMERA_BACKGROUNDS).toEqual(expect.arrayContaining(['none', 'blur', 'blur-strong', 'custom']))
    expect(BUILT_IN_BACKGROUNDS.length).toBeGreaterThanOrEqual(6)
    expect(needsSegmentation('none')).toBe(false)
    expect(needsSegmentation('ocean')).toBe(true)
    expect(needsSegmentation('../../etc')).toBe(false)
  })

  it('recognises pictures by their content, not their name', () => {
    expect(imageTypeFromBytes(bytes(0x89, 0x50, 0x4e, 0x47))).toBe('png')
    expect(imageTypeFromBytes(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('jpg')
    const webp = new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 ')
    expect(imageTypeFromBytes(webp)).toBe('webp')
    expect(imageTypeFromBytes(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg">'))).toBeNull()
    expect(imageTypeFromBytes(new Uint8Array(3))).toBeNull()
  })

  it('only accepts the stored picture names', () => {
    expect(CUSTOM_BACKGROUND_FILE.test('custom-background.png')).toBe(true)
    expect(CUSTOM_BACKGROUND_FILE.test('../custom-background.png')).toBe(false)
    expect(CUSTOM_BACKGROUND_FILE.test('custom-background.svg')).toBe(false)
  })

  it('fills the area without stretching a picture', () => {
    const ctx = { drawImage: vi.fn() }
    drawCover(ctx, { width: 1600, height: 900 }, 400, 400)
    const [, x, y, w, h] = ctx.drawImage.mock.calls[0]
    expect(h).toBe(400)
    expect(w).toBeCloseTo(711.1, 0)
    expect(x).toBeCloseTo(-155.6, 0)
    expect(y).toBe(0)
  })

  it('paints every built-in background', () => {
    const gradient = { addColorStop: vi.fn() }
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
      createLinearGradient: vi.fn(() => gradient),
      createRadialGradient: vi.fn(() => gradient)
    }
    for (const { id } of BUILT_IN_BACKGROUNDS) expect(paintBuiltIn(ctx, id, 100, 100)).toBe(true)
    expect(paintBuiltIn(ctx, 'unknown', 100, 100)).toBe(false)
  })
})
