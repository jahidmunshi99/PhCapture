// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({
  app: { isPackaged: true, relaunch: vi.fn(), quit: vi.fn() },
  desktopCapturer: { getSources: vi.fn() },
  screen: {},
  shell: { openExternal: vi.fn() },
  systemPreferences: { getMediaAccessStatus: vi.fn(() => 'denied') }
}))

const { MAC_BUNDLE_ID, screenAccessMissing } = await import('./screen-access.js')

describe('screenAccessMissing', () => {
  it('blocks a packaged macOS app until macOS grants this copy', () => {
    expect(screenAccessMissing({ platform: 'darwin', packaged: true, status: 'denied' })).toBe(true)
    expect(screenAccessMissing({ platform: 'darwin', packaged: true, status: 'not-determined' })).toBe(true)
    expect(screenAccessMissing({ platform: 'darwin', packaged: true, status: 'granted' })).toBe(false)
  })

  it('asks macOS when no status is given', () => {
    expect(screenAccessMissing({ platform: 'darwin', packaged: true })).toBe(true)
  })

  it('never blocks Windows, Linux or development builds', () => {
    expect(screenAccessMissing({ platform: 'win32', packaged: true, status: 'denied' })).toBe(false)
    expect(screenAccessMissing({ platform: 'linux', packaged: true, status: 'denied' })).toBe(false)
    expect(screenAccessMissing({ platform: 'darwin', packaged: false, status: 'denied' })).toBe(false)
  })
})

it('resets the same bundle id that electron-builder gives the app', () => {
  const config = readFileSync('electron-builder.yml', 'utf8')
  expect(config).toMatch(new RegExp(`^appId: ${MAC_BUNDLE_ID.replaceAll('.', '\\.')}$`, 'm'))
})
