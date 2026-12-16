// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { DEFAULT_BOUNDS, restoreBounds } from './window-state.js'

const primary = { x: 0, y: 0, width: 1920, height: 1040 }
const right = { x: 1920, y: 0, width: 2560, height: 1400 }

describe('restoreBounds', () => {
  it('uses defaults when nothing was saved', () => {
    expect(restoreBounds(null, [primary])).toEqual(DEFAULT_BOUNDS)
  })

  it('shrinks the window to fit a small screen', () => {
    const small = { x: 0, y: 0, width: 1024, height: 728 }
    expect(restoreBounds(null, [small])).toEqual({ width: 1024, height: 728 })
    expect(restoreBounds({ x: 0, y: 0, width: 1300, height: 900 }, [small])).toEqual({ x: 0, y: 0, width: 1024, height: 728 })
  })

  it('restores a window that is still on a display', () => {
    const saved = { x: 2100, y: 100, width: 1300, height: 820 }
    expect(restoreBounds(saved, [primary, right])).toEqual(saved)
  })

  it('drops the position when that display is gone, keeping the size', () => {
    expect(restoreBounds({ x: 2100, y: 100, width: 1300, height: 820 }, [primary])).toEqual({ width: 1300, height: 820 })
  })

  it('never restores a size below the minimum', () => {
    expect(restoreBounds({ x: 10, y: 10, width: 200, height: 100 }, [primary])).toEqual({ x: 10, y: 10, width: 960, height: 640 })
  })
})
