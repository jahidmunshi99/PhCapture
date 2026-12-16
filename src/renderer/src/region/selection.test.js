import { describe, expect, it } from 'vitest'
import { clampRect, fromPoints, handlePosition, isUsable, moveRect, resizeRect } from './selection.js'

const bounds = { width: 1000, height: 800 }

describe('region selection', () => {
  it('builds a rectangle from two points in any direction', () => {
    expect(fromPoints({ x: 300, y: 200 }, { x: 100, y: 50 })).toEqual({ x: 100, y: 50, width: 200, height: 150 })
  })

  it('keeps a moved rectangle inside the screen', () => {
    const rect = { x: 900, y: 700, width: 200, height: 150 }
    expect(moveRect(rect, 50, 50, bounds)).toEqual({ x: 800, y: 650, width: 200, height: 150 })
    expect(clampRect({ x: -20, y: -5, width: 100, height: 100 }, bounds)).toEqual({ x: 0, y: 0, width: 100, height: 100 })
  })

  it('resizes from an edge and from a corner', () => {
    const rect = { x: 100, y: 100, width: 200, height: 100 }
    expect(resizeRect(rect, 'e', { x: 400, y: 0 }, bounds)).toEqual({ x: 100, y: 100, width: 300, height: 100 })
    expect(resizeRect(rect, 'nw', { x: 50, y: 60 }, bounds)).toEqual({ x: 50, y: 60, width: 250, height: 140 })
  })

  it('flips instead of going negative when dragged past the opposite edge', () => {
    const rect = { x: 100, y: 100, width: 200, height: 100 }
    expect(resizeRect(rect, 'w', { x: 350, y: 0 }, bounds)).toEqual({ x: 300, y: 100, width: 50, height: 100 })
  })

  it('places handles on corners and edge midpoints', () => {
    const rect = { x: 0, y: 0, width: 100, height: 50 }
    expect(handlePosition(rect, 'se')).toEqual({ x: 100, y: 50 })
    expect(handlePosition(rect, 'n')).toEqual({ x: 50, y: 0 })
  })

  it('rejects tiny accidental selections', () => {
    expect(isUsable({ x: 0, y: 0, width: 2, height: 40 })).toBe(false)
    expect(isUsable({ x: 0, y: 0, width: 10, height: 10 })).toBe(true)
  })
})
