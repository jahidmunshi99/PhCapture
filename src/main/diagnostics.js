import { app, BrowserWindow, clipboard, dialog, screen } from 'electron'
import { writeFile } from 'node:fs/promises'
import { homedir, release, userInfo, version as osVersion } from 'node:os'
import { join } from 'node:path'
import { createLogBuffer, formatReport, redact } from '@shared/diagnostics.js'
import { systemAudioSupport } from '@shared/recording.js'
import { getPermissionSummary } from './permissions.js'
import { findFfmpeg } from './recording/ffmpeg.js'
import { listRecoverable, readLibrary } from './recording/storage.js'

// Recent main-process warnings and errors, kept in memory only.
export const recentLog = createLogBuffer(50)

export function captureConsole() {
  for (const level of ['warn', 'error']) {
    const original = console[level].bind(console)
    console[level] = (...parts) => {
      recentLog.add(level.toUpperCase(), parts)
      original(...parts)
    }
  }
}

function privacy() {
  let userName = null
  try {
    userName = userInfo().username
  } catch {
    // Some systems have no user entry; the home folder is still replaced.
  }
  return { home: homedir(), userName }
}

export async function buildDiagnosticReport({ settings, shortcuts, updates, renderer = {} }) {
  const ffmpeg = await findFfmpeg()
  const displays = screen.getAllDisplays()
  const library = await readLibrary()
  const recoverable = await listRecoverable()
  const facts = {
    App: {
      version: app.getVersion(),
      packaged: app.isPackaged,
      electron: process.versions.electron,
      chromium: process.versions.chrome
    },
    System: {
      platform: process.platform,
      arch: process.arch,
      release: release(),
      version: osVersion(),
      displays: displays.map((d) => `${d.size.width}x${d.size.height}@${d.scaleFactor}`).join(', ')
    },
    Capture: {
      permissions: Object.entries(getPermissionSummary())
        .map(([k, v]) => `${k}=${v}`)
        .join(', '),
      'system audio': systemAudioSupport(process.platform, release()).available ? 'supported' : 'not supported',
      ffmpeg: ffmpeg ? `found, encoder ${ffmpeg.encoder}, gif ${ffmpeg.gif ? 'yes' : 'no'}` : 'not found',
      'graphics for camera effects': renderer.webgl ?? 'unknown'
    },
    Settings: {
      theme: settings.theme,
      'recording preset': settings.recordingPreset,
      microphone: settings.recordMicrophone,
      'system audio': settings.recordSystemAudio,
      webcam: settings.webcamEnabled,
      'camera background': settings.webcamBackground,
      'save folder': settings.saveFolder ? 'custom' : 'default',
      'update checks': settings.checkForUpdates
    },
    Shortcuts: Object.fromEntries(
      Object.entries(shortcuts).map(([id, s]) => [id, s.accelerator ? `${s.accelerator} (${s.registered ? 'active' : 'in use by another app'})` : 'off'])
    ),
    Updates: { status: updates.status, 'last checked': updates.lastChecked, error: updates.error },
    Library: { recordings: library.length, 'interrupted recordings': recoverable.length }
  }
  return redact(formatReport(facts, recentLog.lines()), privacy())
}

export async function saveDiagnosticReport(webContents, text) {
  const win = BrowserWindow.fromWebContents(webContents)
  const result = await dialog.showSaveDialog(win, {
    title: 'Save diagnostic report',
    defaultPath: join(app.getPath('documents'), `PhCapture diagnostic report ${new Date().toISOString().slice(0, 10)}.txt`),
    filters: [{ name: 'Text', extensions: ['txt'] }]
  })
  if (result.canceled || !result.filePath) return { canceled: true }
  await writeFile(result.filePath, text, 'utf8')
  return { canceled: false }
}

export function copyDiagnosticReport(text) {
  clipboard.writeText(text)
}
