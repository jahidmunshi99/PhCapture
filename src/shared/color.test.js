import { describe, expect, it } from 'vitest'
import { isPixelIn, normaliseHex, pointToPixel, rgbToHex } from './color.js'

describe('color picker helpers', () => {
  it('writes colors as upper-case hex codes', () => {
    expect(rgbToHex(51, 182, 239)).toBe('#33B6EF')
    expect(rgbToHex(0, 0, 10)).toBe('#00000A')
    expect(normaliseHex('#33b6ef')).toBe('#33B6EF')
    expect(normaliseHex('rgb(0,0,0)')).toBeNull()
    expect(normaliseHex(undefined)).toBeNull()
  })

  it('finds the pixel under the pointer, also on scaled displays', () => {
    const view = { width: 1000, height: 500 }
    expect(pointToPixel({ x: 10, y: 20 }, view, { width: 1000, height: 500 })).toEqual({ x: 10, y: 20 })
    expect(pointToPixel({ x: 10.5, y: 20 }, view, { width: 2000, height: 1000 })).toEqual({ x: 21, y: 40 })
    expect(pointToPixel({ x: 1000, y: -3 }, view, { width: 2000, height: 1000 })).toEqual({ x: 1999, y: 0 })
  })

  it('accepts only whole pixels inside the image', () => {
    const image = { width: 10, height: 10 }
    expect(isPixelIn({ x: 9, y: 0 }, image)).toBe(true)
    expect(isPixelIn({ x: 10, y: 0 }, image)).toBe(false)
    expect(isPixelIn({ x: 1.5, y: 0 }, image)).toBe(false)
    expect(isPixelIn(null, image)).toBe(false)
  })
})
