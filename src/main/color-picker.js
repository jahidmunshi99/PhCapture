import { BrowserWindow, clipboard, screen } from 'electron'
import { join } from 'node:path'
import { NOTICE_IPC } from '@shared/ipc.js'
import { normaliseHex } from '@shared/color.js'
import { isRegionCaptureActive, overlayPreloadPath, startRegionCapture } from './capture/region.js'
import { requireScreenAccess } from './screen-access.js'

// Color picker (CLR-01): pick any pixel on the screen; its hex code goes to the clipboard.
//
// Windows: our own overlay with a magnifier over a frozen picture of each display.
// macOS: the system's color sampler, through Chromium's EyeDropper. A macOS screen
// capture holds colors in the display's own color space, so codes read from it would
// be slightly off; the system sampler converts them to sRGB, the space hex codes use.
// It also works without the Screen Recording permission.

const NOTICE_SIZE = { width: 232, height: 48 }
const NOTICE_MS = 1800

// Resolves with a hex code, or null when the user cancels. Runs in the page with a user gesture.
const SAMPLE_SCRIPT = `(async () => {
  try {
    return { hex: (await new EyeDropper().open()).sRGBHex }
  } catch (error) {
    return { canceled: error.name === 'AbortError', error: error.name + ': ' + error.message }
  }
})()`

export function createColorPicker({ loadPage, getMainWindow, toolbar }) {
  let busy = false
  let notice = null

  // A small window that is never focused. It hosts the macOS sampler and then shows the result.
  async function openNotice() {
    if (notice && !notice.isDestroyed()) notice.destroy()
    const win = new BrowserWindow({
      ...NOTICE_SIZE,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      show: false,
      ...(process.platform === 'darwin' ? { type: 'panel' } : {}),
      backgroundColor: '#1C2940',
      title: 'PhCapture color',
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/notice.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    notice = win
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    win.setIgnoreMouseEvents(true)
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.on('closed', () => {
      if (notice === win) notice = null
    })
    await loadPage(win, 'notice')
    return win
  }

  function showNotice(win, payload) {
    if (win.isDestroyed()) return
    const cursor = screen.getCursorScreenPoint()
    const { workArea } = screen.getDisplayNearestPoint(cursor)
    const x = Math.min(cursor.x + 16, workArea.x + workArea.width - NOTICE_SIZE.width)
    const y = Math.min(cursor.y + 16, workArea.y + workArea.height - NOTICE_SIZE.height)
    win.setPosition(Math.round(Math.max(workArea.x, x)), Math.round(Math.max(workArea.y, y)))
    win.webContents.send(NOTICE_IPC.show, payload)
    win.showInactive()
    setTimeout(() => !win.isDestroyed() && win.destroy(), NOTICE_MS)
  }

  async function pickOnOverlay() {
    requireScreenAccess(getMainWindow)
    const result = await startRegionCapture({ preloadPath: overlayPreloadPath(), loadPage, mode: 'color' })
    return result.canceled ? null : result.hex
  }

  async function pickWithSystem(win) {
    const result = await win.webContents.executeJavaScript(SAMPLE_SCRIPT, true)
    if (result.canceled) return null
    const hex = normaliseHex(result.hex)
    if (hex) return hex
    console.warn('[color] the system sampler is not available, using the overlay:', result.error)
    return pickOnOverlay()
  }

  async function pick() {
    if (busy || isRegionCaptureActive()) return
    busy = true
    toolbar.suspend('color')
    let win = null
    try {
      if (process.platform === 'darwin') win = await openNotice()
      const hex = win ? await pickWithSystem(win) : await pickOnOverlay()
      if (!hex) {
        win?.destroy()
        return
      }
      await clipboard.writeText(hex)
      win ??= await openNotice()
      showNotice(win, { hex })
    } catch (error) {
      console.warn('[color] could not pick a color:', error.message)
      if (win && !win.isDestroyed()) win.destroy()
      // Missing screen access opens its own help in the main window.
      if (error.code !== 'SCREEN_PERMISSION') showNotice(await openNotice(), { error: 'Could not read a color.' })
    } finally {
      busy = false
      toolbar.resume('color')
    }
  }

  return { pick }
}
