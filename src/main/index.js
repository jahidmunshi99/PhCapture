import { app, BrowserWindow, Menu, screen, session, shell } from 'electron'
import { readFile } from 'node:fs/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { IPC, TOOLBAR_IPC } from '@shared/ipc.js'
import { createSettingsStore } from './settings-store.js'
import { applySystemSettings, registerIpc, resolveSaveFolder } from './ipc.js'
import { registerCaptureIpc } from './capture/ipc.js'
import { registerRecordingIpc } from './recording/controller.js'
import { buildMenuTemplate } from './menu.js'
import { MIN_SIZE, restoreBounds } from './window-state.js'
import { handleAssetScheme, registerAssetScheme } from './asset-protocol.js'
import { readCustomBackground } from './camera-background.js'
import { createShortcutManager } from './shortcuts.js'
import { createToolbar } from './toolbar.js'
import { createColorPicker } from './color-picker.js'
import { createUpdater } from './updates.js'
import { captureConsole } from './diagnostics.js'

const GITHUB_URL = 'https://github.com/jahidmunshi99/PhCapture'
const isDev = !app.isPackaged && Boolean(process.env.ELECTRON_RENDERER_URL)

// Let tests run against a throwaway profile.
if (process.env.PHCAPTURE_USER_DATA) app.setPath('userData', process.env.PHCAPTURE_USER_DATA)

// Recent warnings and errors are kept in memory for the diagnostic report.
captureConsole()

// The camera background effect loads its model through this scheme; it must be declared before ready.
registerAssetScheme()

const windowStateFile = () => join(app.getPath('userData'), 'window-state.json')
let mainWindow = null
let recording = null
let openingMain = null
let interfaceReady = false // the page has loaded its settings and can run actions
let pendingAction = null // sent as soon as the page is ready

async function readWindowState() {
  try {
    return JSON.parse(await readFile(windowStateFile(), 'utf8'))
  } catch {
    return null
  }
}

// Written synchronously because the app may quit right after the window closes.
function saveWindowState(win) {
  try {
    const state = { ...win.getNormalBounds(), maximized: win.isMaximized() }
    mkdirSync(app.getPath('userData'), { recursive: true })
    writeFileSync(windowStateFile(), JSON.stringify(state), 'utf8')
  } catch (error) {
    console.warn('[window] could not save window state:', error.message)
  }
}

// Loads one of the renderer pages (index or overlay) in dev or production.
function loadPage(win, page) {
  if (isDev) return win.loadURL(`${process.env.ELECTRON_RENDERER_URL}/${page}.html`)
  return win.loadFile(join(import.meta.dirname, `../renderer/${page}.html`))
}

// Brings the main window forward on a page. Often only the capture bar is open,
// so the window may have to be created first.
async function navigate(page) {
  if (page === 'external:github') {
    shell.openExternal(GITHUB_URL)
    return
  }
  // The window stays hidden while recording, so it is not in the video.
  if (!recording?.isRecording()) await showMainWindow()
  mainWindow?.webContents.send(IPC.navigate, page)
}

// Opens the main window if it was closed (the capture bar keeps the app running
// without it). With show: false it stays hidden, for actions that hide it anyway.
async function ensureMainWindow({ show }) {
  if (mainWindow) return
  openingMain ??= createMainWindow({ show }).finally(() => {
    openingMain = null
  })
  await openingMain
}

async function showMainWindow() {
  await ensureMainWindow({ show: true })
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

async function createMainWindow({ show = true } = {}) {
  const saved = await readWindowState()
  const bounds = restoreBounds(saved, screen.getAllDisplays().map((d) => d.workArea))

  const win = new BrowserWindow({
    ...bounds,
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    show: false,
    title: 'PhCapture',
    backgroundColor: '#0B1220',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false
    }
  })
  mainWindow = win
  interfaceReady = false

  // maximize() also shows the window, so a hidden one is maximized when it first appears.
  if (saved?.maximized) {
    if (show) win.maximize()
    else win.once('show', () => win.maximize())
  }
  if (show) win.once('ready-to-show', () => win.show())
  win.on('close', () => saveWindowState(win))
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null
  })

  // No new windows and no navigation away from the app; https links open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => event.preventDefault())

  await loadPage(win, 'index')
  return win
}

// Only two capture permissions exist, and only for our own windows:
//   media (microphone, camera)  main window (setup previews) and the hidden recorder;
//                               camera only for the on-screen camera preview while recording
//   display-capture             the hidden recorder only
// Everything else is denied.
function isAudioOrVideo(details) {
  const types = details?.mediaTypes
  return Array.isArray(types) && types.length > 0 && types.every((t) => t === 'audio' || t === 'video')
}

function isVideoOnly(details) {
  const types = details?.mediaTypes
  return Array.isArray(types) && types.length > 0 && types.every((t) => t === 'video')
}

function allowPermission(webContents, permission, details) {
  const isMain = Boolean(mainWindow) && webContents === mainWindow.webContents
  const isRecorder = Boolean(recording?.isRecorderContents(webContents))
  if (permission === 'media') {
    // The on-screen camera preview may open the camera only (no microphone).
    if (recording?.isCameraPreviewContents(webContents)) return isVideoOnly(details)
    return (isMain || isRecorder) && isAudioOrVideo(details)
  }
  if (permission === 'display-capture') return isRecorder
  return false
}

function lockDownSession() {
  // No spell checking anywhere: it would download dictionaries from Google,
  // and PhCapture makes no network requests except the update check.
  session.defaultSession.setSpellCheckerEnabled(false)
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) =>
    callback(allowPermission(webContents, permission, details))
  )
  // Checks (for example device labels in enumerateDevices) carry the media type separately.
  session.defaultSession.setPermissionCheckHandler((webContents, permission, _origin, details) => {
    if (!webContents) return false
    if (permission === 'media') return allowPermission(webContents, 'media', { mediaTypes: [details?.mediaType === 'video' ? 'video' : 'audio'] })
    return allowPermission(webContents, permission, details)
  })
}

// Only one PhCapture at a time; a second launch brings back the first.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  let reopen = null // set once the app has started
  app.on('second-instance', () => reopen?.())

  app.whenReady().then(async () => {
    const store = createSettingsStore(join(app.getPath('userData'), 'settings.json'))
    const settings = await store.load()
    applySystemSettings(settings)
    lockDownSession()
    handleAssetScheme(session.defaultSession)
    const sendToMain = (channel, payload) => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send(channel, payload)
    }
    const updater = createUpdater({
      getSettings: () => store.get(),
      send: (state) => sendToMain(IPC.updateState, state),
      isBusy: () => Boolean(recording?.isRecording())
    })
    const shortcuts = createShortcutManager({
      getRecording: () => recording,
      sendToInterface: async (payload) => {
        // Choosing a window needs the list in the main window. Everything else runs
        // without showing it first; a screenshot brings it forward with the editor.
        if (payload.action === 'screenshotWindow') await showMainWindow()
        else await ensureMainWindow({ show: false })
        if (interfaceReady) sendToMain(IPC.shortcutTriggered, payload)
        else pendingAction = payload
      },
      pickColor: () => colorPicker.pick()
    })
    const mainInUse = () => Boolean(mainWindow) && (mainWindow.isVisible() || mainWindow.isMinimized())
    // Turning the bar off in Settings must not leave the app running with nothing on the screen.
    const showSomething = () => {
      if (!recording?.isRecording() && !mainInUse()) showMainWindow()
    }
    // The bar's close button closes it for now; it is back the next time PhCapture starts.
    // If nothing else is open, that closes PhCapture, except on macOS, where apps stay in the Dock.
    const afterBarClosed = () => {
      if (process.platform !== 'darwin' && !recording?.isRecording() && !mainInUse()) app.quit()
    }
    const toolbar = createToolbar({
      loadPage,
      getSettings: () => store.get(),
      onAction: (action) => {
        if (action === 'open') navigate('home')
        else if (action === 'close') {
          toolbar.setOpen(false)
          afterBarClosed()
        } else shortcuts.run(action)
      },
      onDismissed: afterBarClosed,
      onOpenChange: (open) => sendToMain(TOOLBAR_IPC.openChanged, open)
    })
    const colorPicker = createColorPicker({ loadPage, getMainWindow: () => mainWindow, toolbar })
    registerIpc(store, () => mainWindow, {
      updater,
      shortcuts,
      toolbar,
      showWindow: showMainWindow,
      onInterfaceReady: () => {
        interfaceReady = true
        if (pendingAction) sendToMain(IPC.shortcutTriggered, pendingAction)
        pendingAction = null
      }
    })
    registerCaptureIpc({
      getMainWindow: () => mainWindow,
      getSaveFolder: () => resolveSaveFolder(store.get()),
      loadPage,
      toolbar
    })
    recording = registerRecordingIpc({
      getMainWindow: () => mainWindow,
      getSaveFolder: () => resolveSaveFolder(store.get()),
      loadPage,
      readCameraBackground: () => readCustomBackground(store.get().customBackground),
      toolbar
    })
    shortcuts.apply(settings.shortcuts)
    let appliedShortcuts = JSON.stringify(settings.shortcuts)
    let toolbarShown = settings.showToolbar
    store.onChange((next) => {
      if (next.showToolbar !== toolbarShown) {
        toolbarShown = next.showToolbar
        if (!toolbarShown) showSomething()
        toolbar.setOpen(toolbarShown)
      }
      const text = JSON.stringify(next.shortcuts)
      if (text === appliedShortcuts) return
      appliedShortcuts = text
      shortcuts.apply(next.shortcuts)
      sendToMain(IPC.shortcutsChanged, shortcuts.status())
    })
    app.on('will-quit', () => shortcuts.dispose())
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(buildMenuTemplate({ platform: process.platform, appName: app.getName(), onNavigate: navigate, isDev }))
    )
    // PhCapture starts with only the capture bar; its Settings button opens the main window.
    // With the bar turned off in Settings, or if it fails to open, the main window opens instead.
    if (!settings.showToolbar || !(await toolbar.setOpen(true))) await showMainWindow()
    updater.start()

    // Starting PhCapture again, or clicking its Dock icon: brings back a closed bar,
    // and shows the main window if the bar is already there or turned off.
    reopen = () => {
      if (recording?.isRecording()) return
      const barWasClosed = store.get().showToolbar && !toolbar.isOpen()
      if (barWasClosed) toolbar.setOpen(true)
      if (!barWasClosed || mainInUse()) showMainWindow()
    }
    app.on('activate', reopen)
  })

  // Quitting while recording stops and saves the recording first, then quits.
  app.on('before-quit', (event) => {
    if (recording?.stopForQuit()) event.preventDefault()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !recording?.isRecording()) app.quit()
  })
}
