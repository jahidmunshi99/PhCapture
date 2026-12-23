import { app, desktopCapturer, systemPreferences } from 'electron'
import { execFile } from 'node:child_process'
import { IPC } from '@shared/ipc.js'
import { CaptureError } from './capture/screenshot.js'
import { openPermissionSettings } from './permissions.js'

// macOS Screen Recording access (06-PLATFORM-COMPATIBILITY.md §4).
//
// Until PhCapture is signed with a Developer ID, every build is ad-hoc signed and
// macOS ties the Screen Recording permission to that exact build. After installing
// a new version, System Settings can still show PhCapture switched on while macOS
// refuses the new copy, and every capture bounces the user to System Settings.
// So on macOS we check first, and when access is missing we explain it in the app
// and offer to clear the old entry so that macOS asks again for this copy.

// Must match appId in electron-builder.yml (checked by screen-access.test.js).
export const MAC_BUNDLE_ID = 'org.phcapture.app'

export const SCREEN_PERMISSION_MESSAGE =
  'macOS is not letting PhCapture record the screen yet. Follow the steps in the Screen Recording window to allow it.'

// Only packaged macOS builds are checked: in development (and in CI) the
// permission belongs to the terminal that started Electron.
export function screenAccessMissing({ platform = process.platform, packaged = app.isPackaged, status } = {}) {
  if (platform !== 'darwin' || !packaged) return false
  let value = status
  if (value === undefined) {
    try {
      value = systemPreferences.getMediaAccessStatus('screen')
    } catch {
      return false
    }
  }
  return value !== 'granted'
}

// Throws a SCREEN_PERMISSION error and opens the in-app help when access is missing.
// Called before anything that would make macOS show its own prompt.
export function requireScreenAccess(getMainWindow) {
  if (!screenAccessMissing()) return
  const main = getMainWindow()
  if (main && !main.isDestroyed()) {
    // The capture may have been started from the capture bar or a shortcut, behind other apps.
    if (main.isMinimized()) main.restore()
    main.show()
    main.focus()
    main.webContents.send(IPC.screenAccessHelp)
  }
  throw new CaptureError('SCREEN_PERMISSION', SCREEN_PERMISSION_MESSAGE)
}

function run(file, args) {
  return new Promise((resolve) => {
    execFile(file, args, { timeout: 10000 }, (error) => resolve(!error))
  })
}

// Clears PhCapture's Screen Recording entry, lets macOS register this copy (which
// shows macOS's own prompt), then opens the Screen Recording settings page.
export async function resetScreenAccess(platform = process.platform) {
  if (platform !== 'darwin') return { reset: false }
  const reset = app.isPackaged ? await run('/usr/bin/tccutil', ['reset', 'ScreenCapture', MAC_BUNDLE_ID]) : false
  try {
    await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } })
  } catch {
    // Expected while access is missing; the call only makes macOS list this copy.
  }
  await openPermissionSettings('screen', platform)
  return { reset }
}

// A new permission only applies after PhCapture restarts.
export function relaunchApp() {
  app.relaunch()
  app.quit()
}
