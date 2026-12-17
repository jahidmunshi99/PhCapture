import { describe, expect, it } from 'vitest'
import { buildLabFileName, timestamp } from './filenames.js'

describe('buildLabFileName', () => {
  const date = new Date(2026, 11, 16, 9, 5, 7)

  it('builds a predictable name for a known test', () => {
    expect(buildLabFileName('screen', 'webm', date)).toBe(
      'phcapture-lab_screen_2026-12-16_09-05-07.webm'
    )
  })

  it('rejects unknown test ids and path tricks', () => {
    expect(buildLabFileName('../../etc', 'webm', date)).toBeNull()
    expect(buildLabFileName('screen/..', 'webm', date)).toBeNull()
  })

  it('rejects extensions outside the allowlist', () => {
    expect(buildLabFileName('screen', 'exe', date)).toBeNull()
  })
})

describe('timestamp', () => {
  it('zero-pads every part', () => {
    expect(timestamp(new Date(2026, 0, 2, 3, 4, 5))).toBe('2026-01-02_03-04-05')
  })
})
