import { app, BrowserWindow, Menu, screen, session, shell } from 'electron'
import { readFile } from 'node:fs/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { IPC } from '@shared/ipc.js'
import { createSettingsStore } from './settings-store.js'
import { applySystemSettings, registerIpc, resolveSaveFolder } from './ipc.js'
import { registerCaptureIpc } from './capture/ipc.js'
import { registerRecordingIpc } from './recording/controller.js'
import { buildMenuTemplate } from './menu.js'
import { MIN_SIZE, restoreBounds } from './window-state.js'

const GITHUB_URL = 'https://github.com/jahidmunshi99/PhCapture'
const isDev = !app.isPackaged && Boolean(process.env.ELECTRON_RENDERER_URL)

// Let tests run against a throwaway profile.
if (process.env.PHCAPTURE_USER_DATA) app.setPath('userData', process.env.PHCAPTURE_USER_DATA)

const windowStateFile = () => join(app.getPath('userData'), 'window-state.json')
let mainWindow = null
let recording = null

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

function navigate(page) {
  if (page === 'external:github') {
    shell.openExternal(GITHUB_URL)
    return
  }
  mainWindow?.webContents.send(IPC.navigate, page)
}

async function createMainWindow() {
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

  if (saved?.maximized) win.maximize()
  win.once('ready-to-show', () => win.show())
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
//   media (microphone)   main window (setup level meter) and the hidden recorder
//   display-capture      the hidden recorder only
// Camera access stays off until the webcam overlay (Phase 4). Everything else is denied.
function isMicOnly(details) {
  const types = details?.mediaTypes
  return Array.isArray(types) && types.length > 0 && types.every((t) => t === 'audio')
}

function allowPermission(webContents, permission, details) {
  const isMain = Boolean(mainWindow) && webContents === mainWindow.webContents
  const isRecorder = Boolean(recording?.isRecorderContents(webContents))
  if (permission === 'media') return (isMain || isRecorder) && isMicOnly(details)
  if (permission === 'display-capture') return isRecorder
  return false
}

function lockDownSession() {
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

// Only one PhCapture at a time; a second launch focuses the first.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  app.whenReady().then(async () => {
    const store = createSettingsStore(join(app.getPath('userData'), 'settings.json'))
    const settings = await store.load()
    applySystemSettings(settings)
    lockDownSession()
    registerIpc(store, () => mainWindow)
    registerCaptureIpc({
      getMainWindow: () => mainWindow,
      getSaveFolder: () => resolveSaveFolder(store.get()),
      loadPage
    })
    recording = registerRecordingIpc({
      getMainWindow: () => mainWindow,
      getSaveFolder: () => resolveSaveFolder(store.get()),
      loadPage
    })
    Menu.setApplicationMenu(
      Menu.buildFromTemplate(buildMenuTemplate({ platform: process.platform, appName: app.getName(), onNavigate: navigate, isDev }))
    )
    await createMainWindow()

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  // Quitting while recording stops and saves the recording first, then quits.
  app.on('before-quit', (event) => {
    if (recording?.stopForQuit()) event.preventDefault()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && !recording?.isRecording()) app.quit()
  })
}
