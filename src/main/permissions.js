import { shell, systemPreferences } from 'electron'

// Reports each permission separately (06-PLATFORM-COMPATIBILITY.md §4).
// Values: granted, denied, restricted, not-determined, not-required, unknown.
export function getPermissionSummary(platform = process.platform) {
  const status = (kind) => {
    if (kind === 'screen' && platform !== 'darwin') return 'not-required'
    if (platform !== 'darwin' && platform !== 'win32') return 'unknown'
    try {
      return systemPreferences.getMediaAccessStatus(kind)
    } catch {
      return 'unknown'
    }
  }
  return {
    screen: status('screen'),
    microphone: status('microphone'),
    camera: status('camera')
  }
}

const SETTINGS_URLS = {
  darwin: {
    screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
    microphone: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
    camera: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera'
  },
  win32: {
    microphone: 'ms-settings:privacy-microphone',
    camera: 'ms-settings:privacy-webcam'
  }
}

export async function openPermissionSettings(kind, platform = process.platform) {
  const url = SETTINGS_URLS[platform]?.[kind]
  if (!url) return false
  await shell.openExternal(url)
  return true
}
