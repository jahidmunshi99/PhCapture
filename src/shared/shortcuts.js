// Global keyboard shortcuts (REC-12): which actions have one, their defaults,
// validation, conflict checks and how a key press becomes an Electron
// accelerator string such as "Alt+Shift+R".

export const SHORTCUT_ACTIONS = Object.freeze([
  { id: 'recordToggle', label: 'Start or stop recording' },
  { id: 'pauseResume', label: 'Pause or resume recording' },
  { id: 'screenshotRegion', label: 'Screenshot of a region' },
  { id: 'screenshotFullScreen', label: 'Screenshot of the full screen' },
  { id: 'pickColor', label: 'Pick a color' }
])

// Alt (Option on macOS) + Shift + a letter: rarely used by other apps, unlike
// Ctrl+Shift combinations, which many editors and browsers already use.
export const DEFAULT_SHORTCUTS = Object.freeze({
  recordToggle: 'Alt+Shift+R',
  pauseResume: 'Alt+Shift+P',
  screenshotRegion: 'Alt+Shift+S',
  screenshotFullScreen: 'Alt+Shift+F',
  pickColor: 'Alt+Shift+C'
})

const MODIFIERS = ['CommandOrControl', 'Control', 'Command', 'Alt', 'Shift', 'Super']
const FUNCTION_KEY = /^F([1-9]|1[0-9]|2[0-4])$/
const NAMED_KEYS = ['PrintScreen', 'Space', 'Tab', 'Home', 'End', 'PageUp', 'PageDown', 'Insert', 'Delete', 'Up', 'Down', 'Left', 'Right']
const PLAIN_KEY = /^[A-Z0-9]$/

const isKey = (part) => PLAIN_KEY.test(part) || FUNCTION_KEY.test(part) || NAMED_KEYS.includes(part)

// True for an accelerator we accept: modifiers first, then exactly one key.
// A letter or digit needs at least one modifier other than Shift, so a
// shortcut can never take over normal typing.
export function isValidAccelerator(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64) return false
  const parts = value.split('+')
  const key = parts.pop()
  if (!isKey(key)) return false
  if (new Set(parts).size !== parts.length || !parts.every((p) => MODIFIERS.includes(p))) return false
  if (PLAIN_KEY.test(key) || NAMED_KEYS.includes(key)) {
    return parts.some((p) => p !== 'Shift') || key === 'PrintScreen'
  }
  return true
}

// The same shortcut written in different ways compares equal.
export function normaliseAccelerator(value, platform = 'win32') {
  const parts = value.split('+')
  const key = parts.pop()
  const mods = parts.map((p) => {
    if (p === 'CommandOrControl') return platform === 'darwin' ? 'Command' : 'Control'
    if (p === 'Super' && platform === 'darwin') return 'Command'
    return p
  })
  return [...new Set(mods)].sort().concat(key).join('+')
}

export function validateShortcuts(shortcuts) {
  if (!shortcuts || typeof shortcuts !== 'object' || Array.isArray(shortcuts)) return { ok: false, error: 'Shortcuts must be an object.' }
  const ids = SHORTCUT_ACTIONS.map((a) => a.id)
  const keys = Object.keys(shortcuts)
  if (keys.length !== ids.length || !ids.every((id) => keys.includes(id))) return { ok: false, error: 'Every shortcut action must be listed.' }
  for (const id of ids) {
    const value = shortcuts[id]
    if (value === '') continue
    if (!isValidAccelerator(value)) return { ok: false, error: `The shortcut for "${id}" is not valid.` }
  }
  const conflict = findDuplicate(shortcuts)
  if (conflict) return { ok: false, error: `Two actions use the same shortcut (${conflict.accelerator}).` }
  return { ok: true }
}

// The first shortcut used by two actions, or null.
export function findDuplicate(shortcuts, platform = 'win32') {
  const seen = new Map()
  for (const { id } of SHORTCUT_ACTIONS) {
    const value = shortcuts[id]
    if (!value) continue
    const norm = normaliseAccelerator(value, platform)
    if (seen.has(norm)) return { accelerator: value, actions: [seen.get(norm), id] }
    seen.set(norm, id)
  }
  return null
}

const CODE_KEYS = {
  Space: 'Space',
  Tab: 'Tab',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Insert: 'Insert',
  Delete: 'Delete',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  PrintScreen: 'PrintScreen'
}

// Turns a keydown event into an accelerator, or null while only modifiers are
// held. Uses event.code, so the result does not depend on the keyboard layout.
export function acceleratorFromEvent(event, platform = 'win32') {
  const code = event.code ?? ''
  let key = null
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3)
  else if (/^Digit[0-9]$/.test(code)) key = code.slice(5)
  else if (FUNCTION_KEY.test(code)) key = code
  else if (CODE_KEYS[code]) key = CODE_KEYS[code]
  if (!key) return null
  const mods = []
  if (platform === 'darwin') {
    if (event.metaKey) mods.push('Command')
    if (event.ctrlKey) mods.push('Control')
  } else {
    if (event.ctrlKey) mods.push('Control')
    if (event.metaKey) mods.push('Super')
  }
  if (event.altKey) mods.push('Alt')
  if (event.shiftKey) mods.push('Shift')
  return [...mods, key].join('+')
}

// How a shortcut is shown: macOS symbols on a Mac, words elsewhere.
export function formatAccelerator(value, platform = 'win32') {
  if (!value) return 'Off'
  const mac = platform === 'darwin'
  const names = mac
    ? { CommandOrControl: '⌘', Command: '⌘', Control: '⌃', Alt: '⌥', Shift: '⇧', Super: '⌘' }
    : { CommandOrControl: 'Ctrl', Command: 'Win', Control: 'Ctrl', Alt: 'Alt', Shift: 'Shift', Super: 'Win' }
  const parts = value.split('+').map((p) => names[p] ?? p)
  return mac ? parts.join('') : parts.join('+')
}
