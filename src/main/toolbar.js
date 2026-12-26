import { app, BrowserWindow, ipcMain, screen } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TOOLBAR_IPC } from '@shared/ipc.js'
import { placeToolbar, TOOLBAR_ACTIONS, TOOLBAR_SIZE } from '@shared/toolbar.js'

// The capture bar: a small bar that stays above every other window, so a
// screenshot, a recording or a color is one click away (TB-01 to TB-04).
// It is hidden while PhCapture captures or records, so it is never in the result.

const SAVE_DELAY_MS = 400
const stateFile = () => join(app.getPath('userData'), 'toolbar-state.json')

function readPosition() {
  try {
    return JSON.parse(readFileSync(stateFile(), 'utf8'))
  } catch {
    return null
  }
}

function savePosition({ x, y }) {
  try {
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(stateFile(), JSON.stringify({ x, y }), 'utf8')
  } catch (error) {
    console.warn('[toolbar] could not save the position:', error.message)
  }
}

function workAreas() {
  const primary = screen.getPrimaryDisplay()
  return [primary, ...screen.getAllDisplays().filter((d) => d.id !== primary.id)].map((d) => d.workArea)
}

// onAction(action) runs a button; onDismissed() is called when the system or the
// keyboard closed the bar; onOpenChange(open) whenever it opens or closes.
export function createToolbar({ loadPage, getSettings, onAction, onDismissed, onOpenChange }) {
  let win = null
  let loaded = false
  let opened = false
  let quitting = false
  let saveTimer = null
  const suspended = new Set() // reasons the bar is hidden for now

  const alive = () => Boolean(win) && !win.isDestroyed()

  function apply() {
    if (!alive() || !loaded) return
    if (suspended.size > 0) win.hide()
    else if (!win.isVisible()) win.showInactive()
  }

  function keepOnScreen() {
    if (!alive()) return
    const [x, y] = win.getPosition()
    const place = placeToolbar({ x, y }, workAreas())
    if (place.x !== x || place.y !== y) win.setPosition(place.x, place.y)
  }

  async function open() {
    loaded = false
    const isMac = process.platform === 'darwin'
    const bar = new BrowserWindow({
      ...placeToolbar(readPosition(), workAreas()),
      ...TOOLBAR_SIZE,
      frame: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      show: false,
      acceptFirstMouse: true,
      // macOS: a panel works above full-screen apps, and clicking it does not
      // bring PhCapture's other windows in front of the app being captured.
      ...(isMac ? { type: 'panel' } : {}),
      backgroundColor: '#1C2940',
      title: 'PhCapture bar',
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/toolbar.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    win = bar
    bar.setAlwaysOnTop(true, 'screen-saver')
    // Without skipTransformProcessType the Dock icon would disappear for as long as the bar is open.
    if (isMac) bar.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true })
    bar.webContents.on('will-navigate', (event) => event.preventDefault())
    bar.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    bar.on('move', () => {
      clearTimeout(saveTimer)
      saveTimer = setTimeout(() => !bar.isDestroyed() && savePosition(bar.getBounds()), SAVE_DELAY_MS)
    })
    bar.on('close', () => savePosition(bar.getBounds()))
    bar.on('closed', () => {
      if (win !== bar) return
      // Closed by the system or the keyboard (Alt+F4), not by setOpen(false).
      win = null
      opened = false
      if (quitting) return
      onOpenChange(false)
      onDismissed()
    })
    await loadPage(bar, 'toolbar')
    if (win !== bar) return
    loaded = true
    apply()
  }

  // Shows or closes the bar. Resolves with false if it could not be opened.
  async function setOpen(value) {
    if (value === opened) return true
    opened = value
    onOpenChange(opened)
    if (opened) {
      try {
        await open()
        return true
      } catch (error) {
        console.warn('[toolbar] could not open:', error.message)
        return false
      }
    }
    const bar = win
    win = null
    if (bar && !bar.isDestroyed()) bar.close()
    return true
  }

  const handle = (channel, handler) =>
    ipcMain.handle(channel, (event, ...args) => {
      const trusted = alive() && event.sender === win.webContents && event.senderFrame === event.sender.mainFrame
      if (!trusted) return { ok: false, error: { code: 'FORBIDDEN', message: 'Request from an unexpected window.' } }
      return handler(...args)
    })
  handle(TOOLBAR_IPC.getState, () => ({ ok: true, data: { platform: process.platform, theme: getSettings().theme, shortcuts: getSettings().shortcuts } }))
  handle(TOOLBAR_IPC.action, (action) => {
    if (!TOOLBAR_ACTIONS.includes(action)) return { ok: false, error: { code: 'INVALID', message: 'Unknown action.' } }
    onAction(action)
    return { ok: true, data: {} }
  })

  app.on('before-quit', () => {
    quitting = true
  })
  screen.on('display-removed', keepOnScreen)
  screen.on('display-metrics-changed', keepOnScreen)

  return {
    setOpen,
    isOpen: () => opened,
    // Hides the bar for one reason until resume() with the same reason.
    // Returns true if it was on the screen, so the caller can wait for it to go.
    suspend(reason) {
      const wasVisible = alive() && win.isVisible()
      suspended.add(reason)
      apply()
      return wasVisible
    },
    resume(reason) {
      suspended.delete(reason)
      apply()
    }
  }
}
