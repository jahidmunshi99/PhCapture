import { describe, expect, it } from 'vitest'
import { canInstallInApp, friendlyUpdateError, isCheckDue, plainReleaseNotes, releasePageUrl } from './updates.js'

describe('updates', () => {
  it('installs in the app on Windows only until macOS builds are signed', () => {
    expect(canInstallInApp('win32')).toBe(true)
    expect(canInstallInApp('darwin')).toBe(false)
    expect(canInstallInApp('linux', true)).toBe(true)
    expect(canInstallInApp('linux', false)).toBe(false)
  })

  it('checks at most once a day', () => {
    const now = Date.parse('2026-12-17T12:00:00Z')
    expect(isCheckDue(null, now)).toBe(true)
    expect(isCheckDue('2026-12-17T06:00:00Z', now)).toBe(false)
    expect(isCheckDue('2026-12-16T11:59:00Z', now)).toBe(true)
    // A clock that went backwards does not block checks forever.
    expect(isCheckDue('2027-01-01T00:00:00Z', now)).toBe(true)
  })

  it('links only to the official release page', () => {
    expect(releasePageUrl('0.5.0-beta.2')).toBe('https://github.com/jahidmunshi99/PhCapture/releases/tag/v0.5.0-beta.2')
    expect(releasePageUrl('1.0.0/../../evil')).toBe('https://github.com/jahidmunshi99/PhCapture/releases')
    expect(releasePageUrl(null)).toBe('https://github.com/jahidmunshi99/PhCapture/releases')
  })

  it('turns release notes into plain text', () => {
    expect(plainReleaseNotes('<h2>New</h2><ul><li>Faster &amp; smaller</li><li>Fix <b>crash</b></li></ul>')).toBe('New\n• Faster & smaller\n• Fix crash')
    expect(plainReleaseNotes([{ version: '1', note: 'One' }, { version: '2', note: 'Two' }])).toBe('One\n\nTwo')
    expect(plainReleaseNotes('<script>alert(1)</script>x')).toBe('alert(1)x')
    expect(plainReleaseNotes('a'.repeat(2000)).length).toBe(1200)
    expect(plainReleaseNotes(undefined)).toBe('')
  })

  it('explains update errors plainly and only blames the checksum when it failed', () => {
    expect(friendlyUpdateError(Object.assign(new Error('sha512 checksum mismatch, expected a, got b'), { code: 'ERR_CHECKSUM_MISMATCH' }))).toMatch(/checksum/)
    expect(friendlyUpdateError(new Error('Cannot parse update info from latest.yml: YAMLException ... sha512: AAAA'))).toBe('The release information could not be read. Try again later.')
    expect(friendlyUpdateError(new Error('net::ERR_INTERNET_DISCONNECTED'))).toMatch(/internet connection/)
    expect(friendlyUpdateError(new Error('HttpError: 404 "method: GET url: https://github.com/x/releases.atom"'))).toBe('No release is published yet.')
    expect(friendlyUpdateError('weird')).toBe('The update check failed. Try again later.')
  })
})
