import { describe, expect, it } from 'vitest'
import { detectImageFormat, displayLabel, numberedFileName, screenshotFileName, selectionToPixels } from './capture.js'

describe('screenshotFileName', () => {
  const date = new Date(2026, 11, 16, 9, 5, 7)
  it('names PNG and JPEG files with the date and time', () => {
    expect(screenshotFileName('png', date)).toBe('Screenshot 2026-12-16 at 09.05.07.png')
    expect(screenshotFileName('jpeg', date)).toBe('Screenshot 2026-12-16 at 09.05.07.jpg')
  })
})

describe('numberedFileName', () => {
  it('adds a number before the extension for repeats', () => {
    expect(numberedFileName('Shot.png', 1)).toBe('Shot.png')
    expect(numberedFileName('Shot.png', 3)).toBe('Shot (3).png')
  })
})

describe('detectImageFormat', () => {
  it('recognises PNG and JPEG and rejects anything else', () => {
    expect(detectImageFormat(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('png')
    expect(detectImageFormat(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))).toBe('jpeg')
    expect(detectImageFormat(Uint8Array.from([0x4d, 0x5a, 0x90, 0, 0, 0, 0, 0]))).toBeNull()
    expect(detectImageFormat('png')).toBeNull()
  })
})

describe('selectionToPixels', () => {
  it('scales by the display scale factor (Retina, 150% Windows)', () => {
    expect(selectionToPixels({ x: 10, y: 20, width: 100, height: 50 }, 2, 4000, 3000)).toEqual({ x: 20, y: 40, width: 200, height: 100 })
    expect(selectionToPixels({ x: 10, y: 10, width: 100, height: 100 }, 1.5, 4000, 3000)).toEqual({ x: 15, y: 15, width: 150, height: 150 })
  })

  it('handles selections dragged up and to the left', () => {
    expect(selectionToPixels({ x: 110, y: 70, width: -100, height: -50 }, 1, 400, 300)).toEqual({ x: 10, y: 20, width: 100, height: 50 })
  })

  it('clamps to the image and rejects empty selections', () => {
    expect(selectionToPixels({ x: -5, y: -5, width: 20, height: 20 }, 1, 10, 10)).toEqual({ x: 0, y: 0, width: 10, height: 10 })
    expect(selectionToPixels({ x: 5, y: 5, width: 0, height: 10 }, 1, 100, 100)).toBeNull()
  })
})

describe('displayLabel', () => {
  it('shows the name, main display and physical resolution', () => {
    const display = { label: 'Built-in Retina Display', primary: true, scaleFactor: 2, bounds: { width: 1512, height: 982 } }
    expect(displayLabel(display, 0)).toBe('Built-in Retina Display (main) · 3024 × 1964')
    expect(displayLabel({ label: '', primary: false, scaleFactor: 1, bounds: { width: 1920, height: 1080 } }, 1)).toBe('Display 2 · 1920 × 1080')
  })
})
