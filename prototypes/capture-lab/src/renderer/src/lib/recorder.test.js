import { describe, expect, it } from 'vitest'
import { pickMimeType } from './recorder.js'

describe('pickMimeType', () => {
  it('prefers VP9 when supported', () => {
    expect(pickMimeType('video', () => true)).toBe('video/webm;codecs=vp9,opus')
  })

  it('falls back in order', () => {
    const supported = new Set(['video/webm'])
    expect(pickMimeType('video', (t) => supported.has(t))).toBe('video/webm')
  })

  it('returns an empty string when nothing is supported', () => {
    expect(pickMimeType('audio', () => false)).toBe('')
  })
})
