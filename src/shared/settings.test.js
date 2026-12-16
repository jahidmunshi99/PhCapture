import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS, migrateSettings, validateSettingsPatch } from './settings.js'

describe('validateSettingsPatch', () => {
  it('accepts known fields with valid values', () => {
    expect(validateSettingsPatch({ theme: 'light' })).toEqual({ ok: true })
    expect(validateSettingsPatch({ launchAtLogin: true, screenshotFormat: 'jpeg' })).toEqual({ ok: true })
  })

  it('rejects the save folder, so the page cannot pick arbitrary paths', () => {
    expect(validateSettingsPatch({ saveFolder: '/etc' }).ok).toBe(false)
  })

  it('rejects unknown fields, bad values and non-objects', () => {
    expect(validateSettingsPatch({ theme: 'neon' }).ok).toBe(false)
    expect(validateSettingsPatch({ version: 9 }).ok).toBe(false)
    expect(validateSettingsPatch({}).ok).toBe(false)
    expect(validateSettingsPatch(null).ok).toBe(false)
    expect(validateSettingsPatch([]).ok).toBe(false)
  })
})

describe('migrateSettings', () => {
  it('returns defaults for missing or broken data', () => {
    expect(migrateSettings(null)).toEqual(DEFAULT_SETTINGS)
    expect(migrateSettings('oops')).toEqual(DEFAULT_SETTINGS)
  })

  it('upgrades an unversioned file and keeps valid values', () => {
    expect(migrateSettings({ theme: 'light', saveFolder: '/Users/a/Movies' })).toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'light',
      saveFolder: '/Users/a/Movies'
    })
  })

  it('replaces invalid values with defaults', () => {
    expect(migrateSettings({ version: 1, theme: 'neon', launchAtLogin: 'yes' })).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps known values from a newer version', () => {
    expect(migrateSettings({ version: 99, theme: 'system', future: 1 })).toEqual({ ...DEFAULT_SETTINGS, theme: 'system' })
  })
})
