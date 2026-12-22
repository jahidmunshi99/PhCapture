import { BrowserWindow, dialog, ipcMain } from 'electron'
import { basename } from 'node:path'
import { CAPTURE_IPC } from '@shared/ipc.js'
import { IMAGE_FORMATS, screenshotFileName } from '@shared/capture.js'
import { addCapture, getCapture } from './store.js'
import { captureDisplay, captureWindow, CaptureError, listDisplays, listWindows } from './screenshot.js'
import { cancelRegion, confirmRegion, getOverlayContext, isOverlaySender, overlayPreloadPath, pickPixel, startRegionCapture } from './region.js'
import { requireScreenAccess } from '../screen-access.js'
import { addRecent, copyImageToClipboard, readRecent, saveScreenshot, showRecentInFolder } from './files.js'

const ok = (data) => ({ ok: true, data })
const fail = (code, message) => ({ ok: false, error: { code, message } })
const HIDE_DELAY_MS = 300

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function registerCaptureIpc({ getMainWindow, getSaveFolder, loadPage, toolbar }) {
  const isMainSender = (event) => {
    const main = getMainWindow()
    return Boolean(main) && event.sender === main.webContents && event.senderFrame === event.sender.mainFrame
  }

  const handle = (channel, allow, handler) => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!allow(event)) return fail('FORBIDDEN', 'Request from an unexpected window.')
      try {
        return await handler(event, ...args)
      } catch (error) {
        if (error instanceof CaptureError) return fail(error.code, error.message)
        console.error(`[capture] ${channel} failed`, error)
        return fail('INTERNAL', error.message || 'Something went wrong.')
      }
    })
  }
  const fromMain = (channel, handler) => handle(channel, isMainSender, handler)
  const fromOverlay = (channel, handler) => handle(channel, (event) => isOverlaySender(event.sender), handler)

  // Hides PhCapture's window and capture bar while task() takes a picture, so
  // they are not in it. After a capture (or an error to read) the window comes
  // forward; after a cancel everything goes back to how it was.
  async function withInterfaceHidden(task) {
    const main = getMainWindow()
    const wasVisible = Boolean(main?.isVisible()) && !main.isMinimized()
    const wasFocused = wasVisible && main.isFocused()
    if (wasVisible) main.hide()
    const barWasVisible = toolbar.suspend('capture')
    let canceled = false
    try {
      if (wasVisible || barWasVisible) await wait(HIDE_DELAY_MS)
      const result = await task()
      canceled = Boolean(result.canceled)
      return result
    } finally {
      toolbar.resume('capture')
      if (!canceled) showInMain()
      else if (wasVisible && !main.isDestroyed()) {
        if (wasFocused) main.show()
        else main.showInactive()
      }
    }
  }

  function describe(id) {
    const capture = getCapture(id)
    const { width, height } = capture.image.getSize()
    return { captureId: id, width, height, kind: capture.kind, title: capture.title ?? null }
  }

  function showInMain() {
    const main = getMainWindow()
    if (!main) return
    if (main.isMinimized()) main.restore()
    main.show()
    main.focus()
  }

  fromMain(CAPTURE_IPC.listDisplays, () => ok(listDisplays()))

  fromMain(CAPTURE_IPC.listWindows, async () => {
    requireScreenAccess(getMainWindow)
    const exclude = BrowserWindow.getAllWindows().map((win) => win.getMediaSourceId())
    return ok(await listWindows(exclude))
  })

  fromMain(CAPTURE_IPC.fullScreen, async (_event, displayId) => {
    requireScreenAccess(getMainWindow)
    const displays = listDisplays()
    const target = displays.find((d) => d.id === displayId) ?? displays.find((d) => d.primary)
    const { image } = await withInterfaceHidden(() => captureDisplay(target.id))
    return ok(describe(addCapture(image, { kind: 'display', title: target.name })))
  })

  fromMain(CAPTURE_IPC.window, async (_event, sourceId) => {
    if (typeof sourceId !== 'string' || !sourceId.startsWith('window:')) return fail('INVALID', 'Pick a window from the list.')
    requireScreenAccess(getMainWindow)
    const { image, name } = await captureWindow(sourceId)
    return ok(describe(addCapture(image, { kind: 'window', title: name })))
  })

  fromMain(CAPTURE_IPC.region, async () => {
    requireScreenAccess(getMainWindow)
    const result = await withInterfaceHidden(() => startRegionCapture({ preloadPath: overlayPreloadPath(), loadPage }))
    return ok(result.canceled ? { canceled: true } : { canceled: false, ...describe(result.captureId) })
  })

  fromMain(CAPTURE_IPC.getImage, (_event, captureId) => {
    const capture = getCapture(captureId)
    if (!capture) return fail('NOT_FOUND', 'This capture is no longer available.')
    const { width, height } = capture.image.getSize()
    return ok({ width, height, png: new Uint8Array(capture.image.toPNG()) })
  })

  fromMain(CAPTURE_IPC.save, async (event, request) => {
    const format = request?.format
    if (!IMAGE_FORMATS.includes(format)) return fail('INVALID', 'Choose PNG or JPEG.')
    const bytes = request?.bytes
    let filePath = null
    if (request?.saveAs) {
      const result = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {
        title: 'Save screenshot',
        defaultPath: `${getSaveFolder()}/${screenshotFileName(format)}`,
        filters: format === 'png' ? [{ name: 'PNG image', extensions: ['png'] }] : [{ name: 'JPEG image', extensions: ['jpg', 'jpeg'] }]
      })
      if (result.canceled || !result.filePath) return ok({ canceled: true })
      filePath = result.filePath
    }
    const path = await saveScreenshot({ folder: getSaveFolder(), bytes, format, filePath })
    const entry = {
      path,
      name: basename(path),
      kind: 'screenshot',
      width: request.width,
      height: request.height,
      bytes: bytes.byteLength,
      createdAt: new Date().toISOString()
    }
    await addRecent(entry)
    return ok({ canceled: false, ...entry })
  })

  fromMain(CAPTURE_IPC.copy, async (_event, bytes) => ok(await copyImageToClipboard(bytes)))
  fromMain(CAPTURE_IPC.recentList, async () => ok(await readRecent()))
  fromMain(CAPTURE_IPC.recentShow, async (_event, path) => {
    await showRecentInFolder(path)
    return ok({})
  })

  fromOverlay(CAPTURE_IPC.overlayContext, (event) => {
    const context = getOverlayContext(event.sender)
    return context ? ok(context) : fail('NOT_FOUND', 'Region capture ended.')
  })
  fromOverlay(CAPTURE_IPC.overlayConfirm, (event, selection) => {
    const valid = selection && ['x', 'y', 'width', 'height'].every((k) => Number.isFinite(selection[k]))
    if (!valid) return fail('INVALID', 'Invalid selection.')
    confirmRegion(event.sender, selection)
    return ok({})
  })
  fromOverlay(CAPTURE_IPC.overlayPickColor, (event, pixel) => {
    pickPixel(event.sender, pixel)
    return ok({})
  })
  fromOverlay(CAPTURE_IPC.overlayCancel, () => {
    cancelRegion()
    return ok({})
  })
}
