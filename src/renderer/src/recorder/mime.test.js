import { describe, expect, it } from 'vitest'
import { pickRecorderMimeType } from './mime.js'

describe('pickRecorderMimeType', () => {
  it('prefers VP9 with Opus when audio is recorded', () => {
    expect(pickRecorderMimeType(true, () => true)).toBe('video/webm;codecs=vp9,opus')
  })
  it('uses a video-only type without audio', () => {
    expect(pickRecorderMimeType(false, () => true)).toBe('video/webm;codecs=vp9')
  })
  it('falls back to VP8 and then to no preference', () => {
    expect(pickRecorderMimeType(true, (t) => t.includes('vp8'))).toBe('video/webm;codecs=vp8,opus')
    expect(pickRecorderMimeType(true, () => false)).toBe('')
  })
})
