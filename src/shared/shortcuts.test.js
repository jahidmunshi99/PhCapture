import { describe, expect, it } from 'vitest'
import { acceleratorFromEvent, DEFAULT_SHORTCUTS, findDuplicate, formatAccelerator, isValidAccelerator, validateShortcuts } from './shortcuts.js'

describe('global shortcuts', () => {
  it('accepts modifier combinations and function keys, refuses plain typing', () => {
    expect(isValidAccelerator('Alt+Shift+R')).toBe(true)
    expect(isValidAccelerator('CommandOrControl+Shift+5')).toBe(true)
    expect(isValidAccelerator('F9')).toBe(true)
    expect(isValidAccelerator('PrintScreen')).toBe(true)
    expect(isValidAccelerator('Shift+PrintScreen')).toBe(true)
    expect(isValidAccelerator('R')).toBe(false)
    expect(isValidAccelerator('Shift+R')).toBe(false)
    expect(isValidAccelerator('Alt+Alt+R')).toBe(false)
    expect(isValidAccelerator('Alt+Shift')).toBe(false)
    expect(isValidAccelerator('Hyper+R')).toBe(false)
    expect(isValidAccelerator('Alt+Shift+R; rm -rf')).toBe(false)
  })

  it('finds two actions with the same keys, however they are written', () => {
    expect(findDuplicate(DEFAULT_SHORTCUTS)).toBeNull()
    const clash = findDuplicate({ ...DEFAULT_SHORTCUTS, pauseResume: 'Shift+Alt+R' })
    expect(clash.actions).toEqual(['recordToggle', 'pauseResume'])
    expect(findDuplicate({ ...DEFAULT_SHORTCUTS, recordToggle: 'CommandOrControl+R', pauseResume: 'Control+R' }, 'win32')).not.toBeNull()
    expect(findDuplicate({ ...DEFAULT_SHORTCUTS, recordToggle: 'CommandOrControl+R', pauseResume: 'Control+R' }, 'darwin')).toBeNull()
    // Turned-off shortcuts never clash.
    expect(findDuplicate({ ...DEFAULT_SHORTCUTS, recordToggle: '', pauseResume: '' })).toBeNull()
  })

  it('validates a whole shortcut set', () => {
    expect(validateShortcuts(DEFAULT_SHORTCUTS).ok).toBe(true)
    expect(validateShortcuts({ ...DEFAULT_SHORTCUTS, recordToggle: '' }).ok).toBe(true)
    expect(validateShortcuts({ ...DEFAULT_SHORTCUTS, extra: 'Alt+X' }).ok).toBe(false)
    expect(validateShortcuts({ recordToggle: 'Alt+Shift+R' }).ok).toBe(false)
    expect(validateShortcuts({ ...DEFAULT_SHORTCUTS, recordToggle: 'Q' }).ok).toBe(false)
    expect(validateShortcuts(null).ok).toBe(false)
  })

  it('turns key presses into accelerators by key position', () => {
    expect(acceleratorFromEvent({ code: 'KeyR', altKey: true, shiftKey: true })).toBe('Alt+Shift+R')
    expect(acceleratorFromEvent({ code: 'Digit5', ctrlKey: true })).toBe('Control+5')
    expect(acceleratorFromEvent({ code: 'KeyS', metaKey: true, shiftKey: true }, 'darwin')).toBe('Command+Shift+S')
    expect(acceleratorFromEvent({ code: 'F8' })).toBe('F8')
    expect(acceleratorFromEvent({ code: 'ShiftLeft', shiftKey: true })).toBeNull()
  })

  it('shows shortcuts the way each system writes them', () => {
    expect(formatAccelerator('Alt+Shift+R', 'win32')).toBe('Alt+Shift+R')
    expect(formatAccelerator('Alt+Shift+R', 'darwin')).toBe('⌥⇧R')
    expect(formatAccelerator('CommandOrControl+S', 'darwin')).toBe('⌘S')
    expect(formatAccelerator('', 'win32')).toBe('Off')
  })
})
