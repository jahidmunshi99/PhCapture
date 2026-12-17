import { app, BrowserWindow, session, shell } from 'electron'
import { join } from 'node:path'
import { registerIpc, getSelectedSourceId, resolveDisplayMediaSource } from './ipc.js'

const isDev = !app.isPackaged && Boolean(process.env.ELECTRON_RENDERER_URL)

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0B1220',
    title: 'PhCapture Capture Lab',
    show: false,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  win.once('ready-to-show', () => win.show())

  // Never open new Electron windows from content; external links go to the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => event.preventDefault())

  if (isDev) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    win.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
}

function configureSession() {
  const ses = session.defaultSession

  // Only camera/microphone ("media") and display capture are allowed.
  const allowed = new Set(['media', 'display-capture'])
  ses.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(allowed.has(permission))
  })
  ses.setPermissionCheckHandler((_wc, permission) => allowed.has(permission))

  // getDisplayMedia() in the renderer lands here. We grant the source the user
  // picked in the Lab UI, and ask for system audio loopback when requested.
  ses.setDisplayMediaRequestHandler(async (request, callback) => {
    try {
      const source = await resolveDisplayMediaSource(getSelectedSourceId())
      if (!source) {
        callback(null)
        return
      }
      const wantsAudio = Boolean(request.audioRequested)
      callback(wantsAudio ? { video: source, audio: 'loopback' } : { video: source })
    } catch (error) {
      console.error('[capture-lab] display media request failed', error)
      callback(null)
    }
  })
}

app.whenReady().then(() => {
  configureSession()
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
