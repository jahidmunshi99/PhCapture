import { CAMERA_BACKGROUNDS, CUSTOM_BACKGROUND_FILE } from './cameraBackground.js'
import { START_DELAYS } from './recording.js'
import { DEFAULT_SHORTCUTS, findDuplicate, validateShortcuts } from './shortcuts.js'
import { DEFAULT_WEBCAM, WEBCAM_ANCHORS, WEBCAM_BORDER_COLORS, WEBCAM_SHAPES, WEBCAM_SIZE } from './webcam.js'

// Settings schema, defaults, validation and migrations.
// Shared by the main process (which owns the file) and the renderer (for display).

export const SETTINGS_VERSION = 8

export const THEMES = ['dark', 'light', 'system']
export const SCREENSHOT_FORMATS = ['png', 'jpeg']
export const RECORDING_PRESET_IDS = ['balanced', 'high', 'small']

export const DEFAULT_SETTINGS = Object.freeze({
  version: SETTINGS_VERSION,
  theme: 'dark',
  screenshotFormat: 'png',
  saveFolder: null, // null means the default: Videos/PhCapture
  launchAtLogin: false,
  // PhCapture starts with only the always-on-top capture bar. Off: it starts with the main window.
  showToolbar: true,
  // Recording choices are remembered between recordings.
  recordingPreset: 'balanced',
  recordMicrophone: false,
  microphoneId: 'default',
  recordSystemAudio: false,
  // 0: the recording bar waits for a click on Start. 3 or 5: starts by itself after that many seconds.
  recordStartDelay: 0,
  // Drawing on the screen while recording (full screen and region).
  recordAnnotations: true,
  // Webcam overlay (Phase 4).
  webcamEnabled: false,
  cameraId: 'default',
  webcamShape: DEFAULT_WEBCAM.shape,
  webcamAnchor: DEFAULT_WEBCAM.anchor,
  webcamX: DEFAULT_WEBCAM.x,
  webcamY: DEFAULT_WEBCAM.y,
  webcamSize: DEFAULT_WEBCAM.size,
  webcamBorder: DEFAULT_WEBCAM.border,
  webcamBorderColor: DEFAULT_WEBCAM.borderColor,
  webcamMirror: DEFAULT_WEBCAM.mirror,
  // Shows the camera on the screen while recording, so you can see yourself.
  webcamPreview: true,
  // Camera background (Phase 5). customBackground is the stored picture's file
  // name, set only by the main process after the user picks a picture.
  webcamBackground: 'none',
  customBackground: null,
  // Global keyboard shortcuts (Phase 5). An empty string turns one off.
  shortcuts: DEFAULT_SHORTCUTS,
  // Updates (Phase 5): look for a new version on GitHub at launch, at most once a day.
  checkForUpdates: true
})

// Fields the renderer may change directly. saveFolder is set only through the
// main-process folder picker, so the page can never choose an arbitrary path.
const RENDERER_FIELDS = {
  theme: (value) => THEMES.includes(value),
  screenshotFormat: (value) => SCREENSHOT_FORMATS.includes(value),
  launchAtLogin: (value) => typeof value === 'boolean',
  showToolbar: (value) => typeof value === 'boolean',
  recordingPreset: (value) => RECORDING_PRESET_IDS.includes(value),
  recordMicrophone: (value) => typeof value === 'boolean',
  microphoneId: (value) => typeof value === 'string' && value.length > 0 && value.length <= 512,
  recordSystemAudio: (value) => typeof value === 'boolean',
  recordStartDelay: (value) => START_DELAYS.includes(value),
  recordAnnotations: (value) => typeof value === 'boolean',
  webcamEnabled: (value) => typeof value === 'boolean',
  cameraId: (value) => typeof value === 'string' && value.length > 0 && value.length <= 512,
  webcamShape: (value) => WEBCAM_SHAPES.includes(value),
  webcamAnchor: (value) => WEBCAM_ANCHORS.includes(value),
  webcamX: (value) => Number.isFinite(value) && value >= 0 && value <= 1,
  webcamY: (value) => Number.isFinite(value) && value >= 0 && value <= 1,
  webcamSize: (value) => Number.isFinite(value) && value >= WEBCAM_SIZE.min && value <= WEBCAM_SIZE.max,
  webcamBorder: (value) => typeof value === 'boolean',
  webcamBorderColor: (value) => WEBCAM_BORDER_COLORS.includes(value),
  webcamMirror: (value) => typeof value === 'boolean',
  webcamPreview: (value) => typeof value === 'boolean',
  webcamBackground: (value) => CAMERA_BACKGROUNDS.includes(value),
  shortcuts: (value) => validateShortcuts(value).ok,
  checkForUpdates: (value) => typeof value === 'boolean'
}

const COPIED_FIELDS = [
  'showToolbar',
  'recordingPreset',
  'recordMicrophone',
  'microphoneId',
  'recordSystemAudio',
  'recordStartDelay',
  'recordAnnotations',
  'webcamEnabled',
  'cameraId',
  'webcamShape',
  'webcamAnchor',
  'webcamX',
  'webcamY',
  'webcamSize',
  'webcamBorder',
  'webcamBorderColor',
  'webcamMirror',
  'webcamPreview',
  'webcamBackground',
  'checkForUpdates'
]

export function validateSettingsPatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return { ok: false, error: 'Settings change must be an object.' }
  }
  const keys = Object.keys(patch)
  if (keys.length === 0) return { ok: false, error: 'Settings change is empty.' }
  for (const key of keys) {
    const check = RENDERER_FIELDS[key]
    if (!check) return { ok: false, error: `"${key}" cannot be changed here.` }
    if (!check(patch[key])) return { ok: false, error: `"${key}" has an invalid value.` }
  }
  return { ok: true }
}

// Each entry upgrades settings from version N-1 to N.
const MIGRATIONS = {
  // Version 0 is any file written before versioning existed.
  1: (old) => ({ ...old, version: 1 }),
  // Version 2 adds the recording choices; sanitize() fills their defaults.
  2: (old) => ({ ...old, version: 2 }),
  // Version 3 adds drawing and webcam choices; sanitize() fills their defaults.
  3: (old) => ({ ...old, version: 3 }),
  // Version 4 adds camera background, shortcuts and update checks.
  4: (old) => ({ ...old, version: 4 }),
  // Version 5 adds the on-screen camera preview while recording.
  5: (old) => ({ ...old, version: 5 }),
  // Version 6 adds how a recording starts (click, or after 3 or 5 seconds).
  6: (old) => ({ ...old, version: 6 }),
  // Version 7 adds the capture bar and the color picker shortcut.
  7: (old) => ({ ...old, version: 7 }),
  // Version 8 starts PhCapture with only the capture bar. The bar was off unless
  // turned on until now, so an "off" from before is not a choice to keep.
  8: (old) => ({ ...old, version: 8, showToolbar: true })
}

function sanitize(settings) {
  const clean = { ...DEFAULT_SETTINGS }
  if (THEMES.includes(settings.theme)) clean.theme = settings.theme
  if (SCREENSHOT_FORMATS.includes(settings.screenshotFormat)) clean.screenshotFormat = settings.screenshotFormat
  if (typeof settings.saveFolder === 'string' && settings.saveFolder.length > 0) clean.saveFolder = settings.saveFolder
  if (typeof settings.launchAtLogin === 'boolean') clean.launchAtLogin = settings.launchAtLogin
  if (typeof settings.customBackground === 'string' && CUSTOM_BACKGROUND_FILE.test(settings.customBackground)) {
    clean.customBackground = settings.customBackground
  }
  // Shortcuts are kept one by one, so one broken entry does not lose the others.
  if (settings.shortcuts && typeof settings.shortcuts === 'object') {
    const merged = { ...DEFAULT_SHORTCUTS }
    for (const id of Object.keys(DEFAULT_SHORTCUTS)) {
      if (typeof settings.shortcuts[id] === 'string') merged[id] = settings.shortcuts[id]
    }
    // An action added by an update must not take keys the user already gave to
    // another action; it starts turned off instead.
    for (const id of Object.keys(DEFAULT_SHORTCUTS)) {
      if (typeof settings.shortcuts[id] === 'string') continue
      if (findDuplicate(merged)?.actions.includes(id)) merged[id] = ''
    }
    clean.shortcuts = validateShortcuts(merged).ok ? merged : { ...DEFAULT_SHORTCUTS }
  }
  for (const key of COPIED_FIELDS) {
    if (RENDERER_FIELDS[key](settings[key])) clean[key] = settings[key]
  }
  return clean
}

// Turns whatever is on disk into valid current settings. Unknown or broken
// values fall back to defaults instead of crashing the app.
export function migrateSettings(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...DEFAULT_SETTINGS }
  let current = { ...raw }
  let version = Number.isInteger(current.version) ? current.version : 0
  if (version > SETTINGS_VERSION) {
    // Written by a newer PhCapture. Keep what we understand.
    return sanitize({ ...current, version: SETTINGS_VERSION })
  }
  while (version < SETTINGS_VERSION) {
    version += 1
    current = MIGRATIONS[version](current)
  }
  return sanitize(current)
}
