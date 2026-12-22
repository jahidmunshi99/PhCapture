import { describe, expect, it } from 'vitest'
import { placeToolbar } from './toolbar.js'

const main = { x: 0, y: 25, width: 1440, height: 875 }
const second = { x: 1440, y: 0, width: 1920, height: 1040 }
const size = { width: 300, height: 48 }

describe('capture bar position', () => {
  it('starts in the top right corner of the main display', () => {
    expect(placeToolbar(null, [main, second], size)).toEqual({ x: 1124, y: 41 })
    expect(placeToolbar({ x: 'left', y: 0 }, [main], size)).toEqual({ x: 1124, y: 41 })
  })

  it('stays where the user left it, on any display', () => {
    expect(placeToolbar({ x: 10, y: 700 }, [main, second], size)).toEqual({ x: 10, y: 700 })
    expect(placeToolbar({ x: 3000, y: 900 }, [main, second], size)).toEqual({ x: 3000, y: 900 })
  })

  it('comes back onto the screen when it hangs over an edge or its display is gone', () => {
    expect(placeToolbar({ x: -50, y: 880 }, [main], size)).toEqual({ x: 0, y: 852 })
    expect(placeToolbar({ x: 3000, y: 900 }, [main], size)).toEqual({ x: 1124, y: 41 })
  })
})
