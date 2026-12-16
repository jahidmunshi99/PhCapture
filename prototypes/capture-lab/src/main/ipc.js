import { app, desktopCapturer, ipcMain, shell, systemPreferences } from 'electron'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import os from 'node:os'
import { buildLabFileName } from '@shared/filenames.js'

const MAX_FILE_BYTES = 1024 * 1024 * 1024 // 1 GB is far more than a 10-second test needs.
const SOURCE_TYPES = ['screen', 'window']

let lastListedSourceIds = new Set()
let selectedSourceId = null

export function getSelectedSourceId() {
  return selectedSourceId
}

export async function resolveDisplayMediaSource(sourceId) {
  if (!sourceId) return null
  const type = sourceId.startsWith('screen:') ? 'screen' : 'window'
  const sources = await desktopCapturer.getSources({ types: [type] })
  return sources.find((source) => source.id === sourceId) ?? null
}

function labFolder() {
  return join(app.getPath('videos'), 'PhCapture Lab')
}

function mediaAccess(kind) {
  if (process.platform !== 'darwin' && process.platform !== 'win32') return 'unknown'
  if (kind === 'screen' && process.platform !== 'darwin') return 'not-required'
  try {
    return systemPreferences.getMediaAccessStatus(kind)
  } catch {
    return 'unknown'
  }
}

const PRIVACY_URLS = {
  darwin: {
    screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture',
    microphone: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone',
    camera: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Camera',
    'system-audio': 'x-apple.systempreferences:com.apple.preference.security?Privacy_AudioCapture'
  },
  win32: {
    microphone: 'ms-settings:privacy-microphone',
    camera: 'ms-settings:privacy-webcam'
  }
}

function ok(data) {
  return { ok: true, data }
}

function fail(code, message) {
  return { ok: false, error: { code, message } }
}

export function registerIpc() {
  ipcMain.handle('lab:get-environment', () =>
    ok({
      platform: process.platform,
      arch: process.arch,
      osRelease: os.release(),
      systemVersion: process.getSystemVersion(),
      versions: {
        app: app.getVersion(),
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node
      },
      packaged: app.isPackaged,
      permissions: {
        screen: mediaAccess('screen'),
        microphone: mediaAccess('microphone'),
        camera: mediaAccess('camera')
      }
    })
  )

  ipcMain.handle('lab:list-sources', async (_event, request) => {
    const types = Array.isArray(request?.types)
      ? request.types.filter((type) => SOURCE_TYPES.includes(type))
      : SOURCE_TYPES
    if (types.length === 0) return fail('BAD_REQUEST', 'No valid source types requested.')
    try {
      // Ask for each type separately: a failing window listing must not hide displays.
      const lists = await Promise.all(
        types.map((type) =>
          desktopCapturer
            .getSources({ types: [type], thumbnailSize: { width: 320, height: 180 }, fetchWindowIcons: false })
            .catch((error) => {
              console.warn(`[capture-lab] listing ${type} sources failed`, error)
              return []
            })
        )
      )
      const sources = lists.flat()
      lastListedSourceIds = new Set(sources.map((source) => source.id))
      return ok(
        sources.map((source) => ({
          id: source.id,
          name: source.name,
          kind: source.id.startsWith('screen:') ? 'screen' : 'window',
          displayId: source.display_id || null,
          thumbnail: source.thumbnail.isEmpty() ? null : source.thumbnail.toDataURL()
        }))
      )
    } catch (error) {
      return fail('LIST_FAILED', String(error?.message ?? error))
    }
  })

  ipcMain.handle('lab:select-source', (_event, sourceId) => {
    if (typeof sourceId !== 'string' || !lastListedSourceIds.has(sourceId)) {
      return fail('UNKNOWN_SOURCE', 'Pick a source from the current list.')
    }
    selectedSourceId = sourceId
    return ok({ sourceId })
  })

  ipcMain.handle('lab:save-file', async (_event, request) => {
    const fileName = buildLabFileName(request?.testId, request?.extension)
    if (!fileName) return fail('BAD_REQUEST', 'Unknown test or file type.')
    const bytes = request?.data
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) {
      return fail('EMPTY', 'There was no data to save.')
    }
    if (bytes.byteLength > MAX_FILE_BYTES) return fail('TOO_LARGE', 'File is larger than 1 GB.')
    try {
      const folder = labFolder()
      await mkdir(folder, { recursive: true })
      await writeFile(join(folder, fileName), bytes, { flag: 'wx' })
      return ok({ fileName, bytes: bytes.byteLength })
    } catch (error) {
      return fail('WRITE_FAILED', String(error?.message ?? error))
    }
  })

  ipcMain.handle('lab:open-folder', async () => {
    const folder = labFolder()
    await mkdir(folder, { recursive: true })
    const message = await shell.openPath(folder)
    return message ? fail('OPEN_FAILED', message) : ok({})
  })

  ipcMain.handle('lab:open-privacy-settings', async (_event, kind) => {
    const url = PRIVACY_URLS[process.platform]?.[kind]
    if (!url) return fail('NOT_AVAILABLE', 'No settings page for this permission on this system.')
    await shell.openExternal(url)
    return ok({})
  })
}
