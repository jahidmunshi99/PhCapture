import { describe, expect, it } from 'vitest'
import { addPoint, sanitizeAnnotations } from './annotations.js'

describe('sanitizeAnnotations', () => {
  it('keeps well-formed strokes, shapes and text', () => {
    const input = [
      { type: 'pen', color: '#EF4444', width: 4, points: [[1, 2], [3, 4]] },
      { type: 'arrow', color: '#33B6EF', width: 5, x1: 0, y1: 0, x2: 10, y2: 10 },
      { type: 'text', color: '#F1F5F9', text: 'Hello', x1: 5, y1: 6 }
    ]
    expect(sanitizeAnnotations(input)).toEqual([
      { type: 'pen', color: '#EF4444', width: 4, points: [[1, 2], [3, 4]] },
      { type: 'arrow', color: '#33B6EF', width: 5, x1: 0, y1: 0, x2: 10, y2: 10 },
      { type: 'text', color: '#F1F5F9', text: 'Hello', x1: 5, y1: 6, fontSize: 28 }
    ])
  })

  it('drops unknown types, colours, bad numbers and empty text', () => {
    const input = [
      { type: 'image', color: '#EF4444' },
      { type: 'rect', color: 'red', x1: 0, y1: 0, x2: 1, y2: 1 },
      { type: 'rect', color: '#EF4444', x1: 0, y1: Number.NaN, x2: 1, y2: 1 },
      { type: 'text', color: '#EF4444', text: '   ', x1: 0, y1: 0 },
      { type: 'pen', color: '#EF4444', points: [['a', 1]] },
      null
    ]
    expect(sanitizeAnnotations(input)).toEqual([])
    expect(sanitizeAnnotations('nope')).toEqual([])
  })

  it('limits stroke width', () => {
    const [o] = sanitizeAnnotations([{ type: 'ellipse', color: '#22C55E', width: 999, x1: 0, y1: 0, x2: 5, y2: 5 }])
    expect(o.width).toBe(60)
  })
})

describe('addPoint', () => {
  it('skips points that barely move', () => {
    expect(addPoint([[0, 0]], [0.5, 0.5])).toEqual([[0, 0]])
    expect(addPoint([[0, 0]], [3, 0])).toEqual([[0, 0], [3, 0]])
  })
})
