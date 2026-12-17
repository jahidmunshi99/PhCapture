import { DEFAULT_WEBCAM, WEBCAM_ANCHORS, WEBCAM_BORDER_COLORS, WEBCAM_SHAPES, WEBCAM_SIZE } from './webcam.js'

// Settings schema, defaults, validation and migrations.
// Shared by the main process (which owns the file) and the renderer (for display).

export const SETTINGS_VERSION = 3

export const THEMES = ['dark', 'light', 'system']
export const SCREENSHOT_FORMATS = ['png', 'jpeg']
export const RECORDING_PRESET_IDS = ['balanced', 'high', 'small']

export const DEFAULT_SETTINGS = Object.freeze({
  version: SETTINGS_VERSION,
  theme: 'dark',
  screenshotFormat: 'png',
  saveFolder: null, // null means the default: Videos/PhCapture
  launchAtLogin: false,
  // Recording choices are remembered between recordings.
  recordingPreset: 'balanced',
  recordMicrophone: false,
  microphoneId: 'default',
  recordSystemAudio: false,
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
  webcamMirror: DEFAULT_WEBCAM.mirror
})

// Fields the renderer may change directly. saveFolder is set only through the
// main-process folder picker, so the page can never choose an arbitrary path.
const RENDERER_FIELDS = {
  theme: (value) => THEMES.includes(value),
  screenshotFormat: (value) => SCREENSHOT_FORMATS.includes(value),
  launchAtLogin: (value) => typeof value === 'boolean',
  recordingPreset: (value) => RECORDING_PRESET_IDS.includes(value),
  recordMicrophone: (value) => typeof value === 'boolean',
  microphoneId: (value) => typeof value === 'string' && value.length > 0 && value.length <= 512,
  recordSystemAudio: (value) => typeof value === 'boolean',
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
  webcamMirror: (value) => typeof value === 'boolean'
}

const COPIED_FIELDS = [
  'recordingPreset',
  'recordMicrophone',
  'microphoneId',
  'recordSystemAudio',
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
  'webcamMirror'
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
  3: (old) => ({ ...old, version: 3 })
}

function sanitize(settings) {
  const clean = { ...DEFAULT_SETTINGS }
  if (THEMES.includes(settings.theme)) clean.theme = settings.theme
  if (SCREENSHOT_FORMATS.includes(settings.screenshotFormat)) clean.screenshotFormat = settings.screenshotFormat
  if (typeof settings.saveFolder === 'string' && settings.saveFolder.length > 0) clean.saveFolder = settings.saveFolder
  if (typeof settings.launchAtLogin === 'boolean') clean.launchAtLogin = settings.launchAtLogin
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
