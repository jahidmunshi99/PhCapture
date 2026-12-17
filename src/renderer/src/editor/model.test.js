import { describe, expect, it } from 'vitest'
import {
  addObject,
  commit,
  createDocument,
  createHistory,
  dragRect,
  hitTest,
  moveObject,
  redo,
  removeObject,
  setCrop,
  undo,
  updateObject,
  visibleArea
} from './model.js'

const rect = { id: 'r', type: 'rect', x1: 10, y1: 10, x2: 110, y2: 60, color: '#EF4444', width: 4 }
const arrow = { id: 'a', type: 'arrow', x1: 0, y1: 0, x2: 100, y2: 100, color: '#EF4444', width: 4 }
const text = { id: 't', type: 'text', x1: 200, y1: 200, text: 'Hi', color: '#000', fontSize: 20 }

describe('history', () => {
  it('undoes and redoes changes in order', () => {
    let h = createHistory(createDocument(800, 600))
    h = commit(h, addObject(rect))
    h = commit(h, addObject(arrow))
    expect(h.present.objects).toHaveLength(2)
    h = undo(h)
    expect(h.present.objects.map((o) => o.id)).toEqual(['r'])
    h = undo(h)
    expect(h.present.objects).toHaveLength(0)
    h = redo(h)
    expect(h.present.objects.map((o) => o.id)).toEqual(['r'])
  })

  it('clears redo after a new change', () => {
    let h = createHistory(createDocument(800, 600))
    h = commit(h, addObject(rect))
    h = undo(h)
    h = commit(h, addObject(arrow))
    expect(h.future).toHaveLength(0)
    expect(redo(h)).toBe(h)
  })

  it('does not record changes that change nothing', () => {
    const h = createHistory(createDocument(800, 600))
    expect(commit(h, removeObject('missing'))).toBe(h)
    expect(commit(h, updateObject('missing', { color: 'red' }))).toBe(h)
  })
})

describe('objects', () => {
  it('updates, moves and removes one object', () => {
    let doc = addObject(rect)(createDocument(800, 600))
    doc = updateObject('r', { color: '#22C55E' })(doc)
    expect(doc.objects[0].color).toBe('#22C55E')
    doc = moveObject('r', 5, -5)(doc)
    expect(doc.objects[0]).toMatchObject({ x1: 15, y1: 5, x2: 115, y2: 55 })
    expect(removeObject('r')(doc).objects).toHaveLength(0)
  })
})

describe('crop', () => {
  it('limits the visible area without touching the image', () => {
    const doc = setCrop({ x: 10, y: 20, width: 300, height: 200 })(createDocument(800, 600))
    expect(visibleArea(doc)).toEqual({ x: 10, y: 20, width: 300, height: 200 })
    expect(visibleArea(createDocument(800, 600))).toEqual({ x: 0, y: 0, width: 800, height: 600 })
  })
})

describe('dragRect', () => {
  it('normalises drags in any direction', () => {
    expect(dragRect({ x: 100, y: 100 }, { x: 40, y: 20 })).toEqual({ x: 40, y: 20, width: 60, height: 80 })
  })

  it('locks an aspect ratio', () => {
    expect(dragRect({ x: 0, y: 0 }, { x: 160, y: 10 }, { ratio: 16 / 9 })).toEqual({ x: 0, y: 0, width: 160, height: 90 })
  })

  it('stays inside the image', () => {
    expect(dragRect({ x: 700, y: 500 }, { x: 900, y: 700 }, { bounds: { width: 800, height: 600 } })).toEqual({ x: 700, y: 500, width: 100, height: 100 })
  })
})

describe('hitTest', () => {
  const objects = [rect, arrow, text]
  it('finds lines near the stroke', () => {
    expect(hitTest(objects, { x: 52, y: 49 }, 4)?.id).toBe('a')
  })

  it('finds outline shapes on their border but not in the empty middle', () => {
    expect(hitTest([rect], { x: 60, y: 11 }, 4)?.id).toBe('r')
    expect(hitTest([rect], { x: 60, y: 35 }, 4)).toBeNull()
  })

  it('finds text anywhere in its box and prefers the topmost object', () => {
    expect(hitTest(objects, { x: 205, y: 210 }, 4)?.id).toBe('t')
    expect(hitTest([rect, { ...rect, id: 'top' }], { x: 10, y: 30 }, 4)?.id).toBe('top')
  })
})
