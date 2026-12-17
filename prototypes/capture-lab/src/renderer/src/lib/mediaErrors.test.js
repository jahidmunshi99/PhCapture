import { describe, expect, it } from 'vitest'
import { describeMediaError } from './mediaErrors.js'

describe('describeMediaError', () => {
  it('points macOS users to System Settings on permission errors', () => {
    const text = describeMediaError({ name: 'NotAllowedError' }, { device: 'camera', platform: 'darwin' })
    expect(text).toContain('System Settings')
  })

  it('points Windows users to Windows Settings on permission errors', () => {
    const text = describeMediaError({ name: 'NotAllowedError' }, { device: 'microphone', platform: 'win32' })
    expect(text).toContain('Windows Settings')
  })

  it('explains busy devices', () => {
    expect(describeMediaError({ name: 'NotReadableError' }, { device: 'camera' })).toContain('busy')
  })

  it('falls back to the raw error', () => {
    expect(describeMediaError({ name: 'WeirdError', message: 'boom' })).toBe('WeirdError: boom')
  })
})
