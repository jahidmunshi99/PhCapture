import { describe, expect, it } from 'vitest'
import { computeOverlayRect, squareCrop } from './webcamOverlay.js'

describe('computeOverlayRect', () => {
  it('places the circle in the bottom-right corner by default', () => {
    expect(computeOverlayRect(1920, 1080)).toEqual({ x: 1626, y: 786, size: 270 })
  })

  it('places the circle in the top-left corner', () => {
    expect(computeOverlayRect(1920, 1080, { corner: 'top-left' })).toEqual({ x: 24, y: 24, size: 270 })
  })

  it('clamps the size between 10% and 50% of the height', () => {
    expect(computeOverlayRect(1000, 1000, { sizeRatio: 2 }).size).toBe(500)
    expect(computeOverlayRect(1000, 1000, { sizeRatio: 0 }).size).toBe(100)
  })
})

describe('squareCrop', () => {
  it('crops a landscape camera frame to its centre square', () => {
    expect(squareCrop(1280, 720)).toEqual({ sx: 280, sy: 0, side: 720 })
  })
})
