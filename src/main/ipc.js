import { app, BrowserWindow, dialog, ipcMain, nativeTheme, shell } from 'electron'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { IPC, PERMISSION_KINDS, TOOLBAR_IPC } from '@shared/ipc.js'
import { validateSettingsPatch } from '@shared/settings.js'
import { getPermissionSummary, openPermissionSettings } from './permissions.js'
import { relaunchApp, resetScreenAccess } from './screen-access.js'
import { BackgroundError, readCustomBackground, storeCustomBackground } from './camera-background.js'
import { buildDiagnosticReport, copyDiagnosticReport, saveDiagnosticReport } from './diagnostics.js'

const ok = (data) => ({ ok: true, data })
const fail = (code, message) => ({ ok: false, error: { code, message } })

export function defaultSaveFolder() {
  return join(app.getPath('videos'), 'PhCapture')
}

export function resolveSaveFolder(settings) {
  return settings.saveFolder ?? defaultSaveFolder()
}

// What the renderer sees: settings plus resolved, display-only values.
function publicSettings(settings) {
  return { ...settings, resolvedSaveFolder: resolveSaveFolder(settings) }
}

// Applies settings that live in the OS rather than in the page.
export function applySystemSettings(settings) {
  nativeTheme.themeSource = settings.theme
  if (process.platform === 'darwin' || process.platform === 'win32') {
    if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: settings.launchAtLogin })
  }
}

let getMainWindow = () => null

// Only accept IPC from the main window's top frame (not overlays or iframes).
function fromTrustedSender(event) {
  const main = getMainWindow()
  return Boolean(main) && event.sender === main.webContents && event.senderFrame === event.sender.mainFrame
}

function handle(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    if (!fromTrustedSender(event)) return fail('FORBIDDEN', 'Request from an untrusted frame.')
    try {
      return await handler(event, ...args)
    } catch (error) {
      console.error(`[ipc] ${channel} failed`, error)
      return fail('INTERNAL', 'Something went wrong. Please try again.')
    }
  })
}

export function registerIpc(store, mainWindowGetter, { updater, shortcuts, toolbar, showWindow, onInterfaceReady }) {
  getMainWindow = mainWindowGetter
  store.onChange((settings) => {
    applySystemSettings(settings)
    BrowserWindow.getAllWindows().forEach((win) => win.webContents.send(IPC.settingsChanged, publicSettings(settings)))
  })

  handle(IPC.appInfo, () =>
    ok({
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
      arch: process.arch,
      electron: process.versions.electron
    })
  )

  // Opens the licence notices shipped with the app in the system's text viewer.
  handle(IPC.openNotices, async () => {
    const file = app.isPackaged ? join(process.resourcesPath, 'THIRD-PARTY-NOTICES.md') : join(app.getAppPath(), 'THIRD-PARTY-NOTICES.md')
    const message = await shell.openPath(file)
    return message ? fail('OPEN_FAILED', message) : ok({})
  })

  handle(IPC.settingsGet, () => ok(publicSettings(store.get())))

  handle(IPC.settingsUpdate, async (_event, patch) => {
    const check = validateSettingsPatch(patch)
    if (!check.ok) return fail('INVALID', check.error)
    return ok(publicSettings(await store.update(patch)))
  })

  handle(IPC.chooseSaveFolder, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose where PhCapture saves files',
      defaultPath: resolveSaveFolder(store.get()),
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return ok({ canceled: true })
    const settings = await store.update({ saveFolder: result.filePaths[0] })
    return ok({ canceled: false, settings: publicSettings(settings) })
  })

  handle(IPC.resetSaveFolder, async () => ok(publicSettings(await store.update({ saveFolder: null }))))

  handle(IPC.openSaveFolder, async () => {
    const folder = resolveSaveFolder(store.get())
    await mkdir(folder, { recursive: true })
    const message = await shell.openPath(folder)
    return message ? fail('OPEN_FAILED', message) : ok({})
  })

  handle(IPC.chooseCameraBackground, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    const result = await dialog.showOpenDialog(win, {
      title: 'Choose a camera background picture',
      properties: ['openFile'],
      filters: [{ name: 'Pictures', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    })
    if (result.canceled || result.filePaths.length === 0) return ok({ canceled: true })
    try {
      const name = await storeCustomBackground(result.filePaths[0])
      const settings = await store.update({ customBackground: name, webcamBackground: 'custom' })
      return ok({ canceled: false, settings: publicSettings(settings) })
    } catch (error) {
      if (error instanceof BackgroundError) return fail('INVALID', error.message)
      throw error
    }
  })

  handle(IPC.getCameraBackground, async () => ok(await readCustomBackground(store.get().customBackground)))

  handle(IPC.showWindow, async () => {
    await showWindow()
    return ok({})
  })
  handle(TOOLBAR_IPC.getOpen, () => ok(toolbar.isOpen()))
  handle(TOOLBAR_IPC.setOpen, async (_event, open) => {
    if (typeof open !== 'boolean') return fail('INVALID', 'Expected true or false.')
    await toolbar.setOpen(open)
    return ok(toolbar.isOpen())
  })
  handle(IPC.shortcutsReady, () => {
    onInterfaceReady()
    return ok({})
  })
  handle(IPC.shortcutsStatus, () => ok(shortcuts.status()))
  handle(IPC.shortcutsEditing, (_event, editing) => {
    return ok(shortcuts.setEditing(editing === true))
  })

  handle(IPC.updateGetState, () => ok(updater.getState()))
  handle(IPC.updateCheck, async () => ok(await updater.check()))
  handle(IPC.updateDownload, async () => ok(await updater.download()))
  handle(IPC.updateInstall, () => {
    const result = updater.install()
    return result.ok ? ok({}) : fail('NOT_READY', result.message)
  })

  // The last report shown to the user is the only text that can be copied or saved.
  let lastReport = null
  handle(IPC.diagnosticsCreate, async (_event, renderer) => {
    const webgl = ['yes', 'no'].includes(renderer?.webgl) ? renderer.webgl : 'unknown'
    lastReport = await buildDiagnosticReport({ settings: store.get(), shortcuts: shortcuts.status(), updates: updater.getState(), renderer: { webgl } })
    return ok({ text: lastReport })
  })
  handle(IPC.diagnosticsCopy, () => {
    if (!lastReport) return fail('NOT_READY', 'Create the report first.')
    copyDiagnosticReport(lastReport)
    return ok({})
  })
  handle(IPC.diagnosticsSave, async (event) => {
    if (!lastReport) return fail('NOT_READY', 'Create the report first.')
    return ok(await saveDiagnosticReport(event.sender, lastReport))
  })

  handle(IPC.permissionsGet, () => ok(getPermissionSummary()))

  handle(IPC.permissionsOpenSettings, async (_event, kind) => {
    if (!PERMISSION_KINDS.includes(kind)) return fail('INVALID', 'Unknown permission.')
    const opened = await openPermissionSettings(kind)
    return opened ? ok({}) : fail('NOT_AVAILABLE', 'This system has no settings page for that permission.')
  })

  handle(IPC.screenAccessReset, async () => ok(await resetScreenAccess()))
  handle(IPC.relaunch, () => {
    relaunchApp()
    return ok({})
  })
}
