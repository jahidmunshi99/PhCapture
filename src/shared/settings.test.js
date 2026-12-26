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

describe('recording settings', () => {
  it('adds recording defaults when upgrading version 1 settings', () => {
    const upgraded = migrateSettings({ version: 1, theme: 'light' })
    expect(upgraded).toMatchObject({ version: 8, showToolbar: true, theme: 'light', recordStartDelay: 0, webcamPreview: true, webcamEnabled: false, webcamBackground: 'none', checkForUpdates: true, recordAnnotations: true, recordingPreset: 'balanced', recordMicrophone: false, microphoneId: 'default', recordSystemAudio: false })
  })
  it('accepts valid recording choices and refuses bad ones', () => {
    expect(validateSettingsPatch({ recordingPreset: 'small', recordMicrophone: true, microphoneId: 'abc' }).ok).toBe(true)
    expect(validateSettingsPatch({ recordingPreset: '4k' }).ok).toBe(false)
    expect(validateSettingsPatch({ microphoneId: '' }).ok).toBe(false)
    expect(validateSettingsPatch({ recordSystemAudio: 'on' }).ok).toBe(false)
    expect(validateSettingsPatch({ recordStartDelay: 5 }).ok).toBe(true)
    expect(validateSettingsPatch({ recordStartDelay: 4 }).ok).toBe(false)
    expect(migrateSettings({ version: 6, recordStartDelay: 3 }).recordStartDelay).toBe(3)
    expect(migrateSettings({ version: 6, recordStartDelay: '3' }).recordStartDelay).toBe(0)
  })
})

describe('phase 5 settings', () => {
  it('keeps valid shortcuts, background and update choices and drops bad ones', () => {
    const migrated = migrateSettings({
      version: 4,
      webcamBackground: 'sunset',
      customBackground: '../../secret.png',
      checkForUpdates: false,
      shortcuts: { recordToggle: 'Control+Alt+R', pauseResume: 'Q', screenshotRegion: '', screenshotFullScreen: 'Alt+Shift+F' }
    })
    expect(migrated.webcamBackground).toBe('sunset')
    expect(migrated.customBackground).toBeNull()
    expect(migrated.checkForUpdates).toBe(false)
    // One broken shortcut makes the set invalid, so the defaults come back.
    expect(migrated.shortcuts.recordToggle).toBe('Alt+Shift+R')
    const kept = migrateSettings({ version: 4, customBackground: 'custom-background.jpg', shortcuts: { recordToggle: 'Control+Alt+R', screenshotRegion: '' } })
    expect(kept.customBackground).toBe('custom-background.jpg')
    expect(kept.shortcuts).toMatchObject({ recordToggle: 'Control+Alt+R', screenshotRegion: '', pauseResume: 'Alt+Shift+P' })
  })

  it('adds the color picker shortcut without taking keys that are already in use', () => {
    const old = { recordToggle: 'Alt+Shift+R', pauseResume: 'Alt+Shift+P', screenshotRegion: 'Alt+Shift+S', screenshotFullScreen: 'Alt+Shift+F' }
    expect(migrateSettings({ version: 6, shortcuts: old }).shortcuts).toEqual({ ...old, pickColor: 'Alt+Shift+C' })
    const own = { ...old, screenshotRegion: 'Shift+Alt+C' }
    expect(migrateSettings({ version: 6, shortcuts: own }).shortcuts).toEqual({ ...own, pickColor: '' })
  })

  it('lets the page turn the capture bar on and off', () => {
    expect(validateSettingsPatch({ showToolbar: true }).ok).toBe(true)
    expect(validateSettingsPatch({ showToolbar: 'yes' }).ok).toBe(false)
    // Off until version 8, when PhCapture began to start with the bar; a later "off" is kept.
    expect(migrateSettings({ version: 7, showToolbar: false }).showToolbar).toBe(true)
    expect(migrateSettings({ version: 8, showToolbar: false }).showToolbar).toBe(false)
  })

  it('lets the page change shortcuts and the background but never the stored picture name', () => {
    expect(validateSettingsPatch({ webcamBackground: 'blur' }).ok).toBe(true)
    expect(validateSettingsPatch({ webcamBackground: 'https://example.com/x.png' }).ok).toBe(false)
    expect(validateSettingsPatch({ customBackground: 'custom-background.png' }).ok).toBe(false)
    expect(validateSettingsPatch({ checkForUpdates: 'yes' }).ok).toBe(false)
    expect(validateSettingsPatch({ shortcuts: { recordToggle: 'Alt+Shift+R', pauseResume: 'Alt+Shift+R', screenshotRegion: '', screenshotFullScreen: '' } }).ok).toBe(false)
  })
})
