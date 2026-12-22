import { app, BrowserWindow, ipcMain, screen, session, shell, systemPreferences } from 'electron'
import { release } from 'node:os'
import { basename, join } from 'node:path'
import { stat } from 'node:fs/promises'
import { REC_COMMANDS, REC_IPC } from '@shared/ipc.js'
import {
  RECORDING_PRESETS,
  activeDuration,
  recordingFileName,
  regionToFractions,
  systemAudioSupport,
  validateRecordingRequest
} from '@shared/recording.js'
import { sanitizeAnnotations } from '@shared/annotations.js'
import { previewRect } from '@shared/webcam.js'
import { CaptureError, findCaptureSource } from '../capture/screenshot.js'
import { requireScreenAccess } from '../screen-access.js'
import { startRegionCapture, overlayPreloadPath } from '../capture/region.js'
import { addRecent } from '../capture/files.js'
import { convertToMp4, findFfmpeg, probe } from './ffmpeg.js'
import { createLibrary } from './library.js'
import {
  addToLibrary,
  appendChunk,
  closeSessionFile,
  createSession,
  freeSpace,
  isSessionId,
  listRecoverable,
  placeInFolder,
  readLibrary,
  removeSession,
  updateSessionMeta
} from './storage.js'

// Runs one recording at a time (05-RECORDING-ENGINE.md):
//   main window  -> setup, finalizing progress and the result
//   recorder     -> hidden window that captures and runs MediaRecorder; never throttled
//   HUD          -> small always-on-top bar with start, timer, pause/resume, mute and stop
//   camera       -> optional on-screen camera preview, so the user sees their face
// The recorder streams WebM chunks here; they are appended to a session file,
// and on stop FFmpeg turns the file into MP4 in the save folder.

const MIN_FREE_BYTES_TO_START = 500 * 1024 * 1024
const MIN_FREE_BYTES_WHILE_RECORDING = 200 * 1024 * 1024
const HIDE_DELAY_MS = 300
const RECORDER_READY_TIMEOUT_MS = 30000
const HUD_SIZE = { width: 460, height: 52 }

const ok = (data) => ({ ok: true, data })
const fail = (code, message) => ({ ok: false, error: { code, message } })
// The recording bar is open but nothing has been recorded yet.
const BEFORE_RECORDING = ['preparing', 'ready', 'countdown']
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export function registerRecordingIpc({ getMainWindow, getSaveFolder, loadPage, readCameraBackground, toolbar }) {
  let current = null // the active recording, see start()
  let state = { state: 'idle' }
  let quitting = false

  // ---------- state broadcast ----------

  function publicState() {
    if (!current) return state
    const now = Date.now()
    const running = current.segments.find((s) => s.end === null)
    return {
      ...state,
      sessionId: current.session?.id ?? null,
      // Closed segments only; the interface adds the running one itself so its timer ticks smoothly.
      activeMs: activeDuration(current.segments.filter((s) => s.end !== null), now),
      runningSince: running ? running.start : null,
      micMuted: current.micMuted,
      hasMicrophone: current.hasMicrophone,
      hasSystemAudio: current.hasSystemAudio,
      hasWebcam: current.hasWebcam,
      webcamVisible: current.webcamVisible,
      canAnnotate: current.canAnnotate,
      annotating: current.annotating,
      warnings: current.warnings
    }
  }

  function setState(patch) {
    state = { ...state, ...patch }
    const payload = publicState()
    // The capture bar is not in recordings; the recording bar takes its place.
    if (current || state.state === 'finalizing') toolbar.suspend('recording')
    else toolbar.resume('recording')
    for (const win of [getMainWindow(), current?.hud]) {
      if (win && !win.isDestroyed()) win.webContents.send(REC_IPC.state, payload)
    }
  }

  function addWarning(message) {
    if (!current || current.warnings.includes(message)) return
    current.warnings = [...current.warnings, message]
    setState({})
  }

  // ---------- windows ----------

  function showMain() {
    const main = getMainWindow()
    if (!main || main.isDestroyed()) return
    if (main.isMinimized()) main.restore()
    main.show()
    main.focus()
  }

  async function openRecorderWindow() {
    const win = new BrowserWindow({
      width: 320,
      height: 240,
      show: false,
      skipTaskbar: true,
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/recorder.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        // Hidden windows are throttled by default, which would drop frames.
        backgroundThrottling: false,
        // The audio mixer must run without a click in this never-shown window.
        autoplayPolicy: 'no-user-gesture-required'
      }
    })
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    // Registered before loading: the page asks for its settings as soon as it runs.
    current.recorder = win
    await loadPage(win, 'recorder')
    return win
  }

  function hudPosition(target) {
    const display = target.display ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    const area = display.workArea
    const x = Math.round(area.x + (area.width - HUD_SIZE.width) / 2)
    let y = area.y + 12
    // Keep the HUD out of a recorded region when there is room (07-UI-UX-SPECIFICATION.md, Recording HUD).
    if (target.regionDip) {
      const r = target.regionDip
      const overlaps = y < r.y + r.height && y + HUD_SIZE.height > r.y && x < r.x + r.width && x + HUD_SIZE.width > r.x
      if (overlaps) {
        const below = r.y + r.height + 12
        y = below + HUD_SIZE.height <= area.y + area.height ? below : Math.max(area.y, r.y - HUD_SIZE.height - 12)
      }
    }
    return { x, y }
  }

  async function openHud(target) {
    const { x, y } = hudPosition(target)
    const win = new BrowserWindow({
      x,
      y,
      ...HUD_SIZE,
      frame: false,
      transparent: false,
      resizable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      show: false,
      // macOS: the first click on the bar presses the button instead of only activating the window.
      acceptFirstMouse: true,
      backgroundColor: '#111827',
      title: 'PhCapture recording',
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/hud.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })
    win.setAlwaysOnTop(true, 'screen-saver', 2)
    // Ask the system to leave the HUD out of captures. Honoured on Windows 10 2004+;
    // macOS support depends on the version (to verify on real machines).
    win.setContentProtection(true)
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.on('closed', () => {
      // Closing the HUD by any means must not leave an invisible recording running.
      if (current?.hud === win) {
        current.hud = null
        if (['ready', 'countdown', 'recording', 'paused'].includes(state.state)) stop('stop')
      }
    })
    current.hud = win
    await loadPage(win, 'hud')
    win.showInactive()
    return win
  }

  // ---------- on-screen camera preview ----------

  // While recording with the webcam, the user cannot see the recording, so a
  // small always-on-top window shows the camera. It sits exactly where the
  // webcam is drawn into the recording, with the same shape, so even where the
  // system still captures it (content protection is not honoured everywhere),
  // the recorded webcam covers it. It never takes the mouse or the focus.
  async function openCameraPreview(target, layout) {
    const area = target.regionDip ?? target.display?.bounds ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
    const { x, y, size } = previewRect(layout, area)
    const win = new BrowserWindow({
      x,
      y,
      width: size,
      height: size,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      show: false,
      // Without this, macOS moves a frameless window off the Dock area, away from the recorded webcam spot.
      enableLargerThanScreen: true,
      title: 'PhCapture camera',
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/camera.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        backgroundThrottling: false
      }
    })
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    win.setIgnoreMouseEvents(true)
    win.setContentProtection(true)
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.on('closed', () => {
      if (current?.cameraPreview === win) current.cameraPreview = null
    })
    current.cameraPreview = win
    await loadPage(win, 'camera')
    win.setBounds({ x, y, width: size, height: size })
    if (current?.cameraPreview === win && current.webcamVisible) win.showInactive()
    current?.hud?.moveTop()
    return win
  }

  function showCameraPreview(visible) {
    const win = current?.cameraPreview
    if (!win || win.isDestroyed()) return
    if (visible) {
      win.showInactive()
      current.hud?.moveTop()
    } else {
      win.hide()
    }
  }

  function closeWindow(win) {
    if (win && !win.isDestroyed()) win.destroy()
  }

  // ---------- drawing on the screen (annotations) ----------

  // A transparent window over the recorded display. While drawing it takes the
  // mouse; otherwise it lets clicks through and only shows the drawings. The
  // recorder draws the same objects into the recording, so the overlay itself
  // is kept out of the capture.
  async function openAnnotationOverlay() {
    const rec = current
    const display = rec.target.display
    const win = new BrowserWindow({
      ...display.bounds,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      show: false,
      enableLargerThanScreen: true,
      title: 'PhCapture drawing',
      webPreferences: {
        preload: join(import.meta.dirname, '../preload/annotate.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true
      }
    })
    win.setAlwaysOnTop(true, 'screen-saver', 1)
    win.setContentProtection(true)
    if (process.platform === 'darwin') win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.webContents.on('will-navigate', (event) => event.preventDefault())
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.on('closed', () => {
      if (current?.overlay === win) {
        current.overlay = null
        current.annotating = false
        setState({})
      }
    })
    rec.overlay = win
    await loadPage(win, 'annotate')
    win.setBounds(display.bounds)
    return win
  }

  async function setAnnotating(on) {
    const rec = current
    if (!rec || !rec.canAnnotate) return
    if (on && !rec.overlay) await openAnnotationOverlay()
    const win = rec.overlay
    if (!win || win.isDestroyed()) return
    rec.annotating = on
    win.setIgnoreMouseEvents(!on)
    win.webContents.send(REC_IPC.annotateState, { annotating: on })
    if (on) {
      win.show()
      win.focus()
    } else {
      win.showInactive()
    }
    if (rec.cameraPreview && !rec.cameraPreview.isDestroyed()) rec.cameraPreview.moveTop()
    rec.hud?.moveTop()
    setState({})
  }

  // ---------- permissions for the recorder ----------

  // getDisplayMedia() in the recorder lands here; we grant exactly the chosen source.
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const recorder = current?.recorder
    const allowed = recorder && !recorder.isDestroyed() && request.frame && request.frame === recorder.webContents.mainFrame
    if (!allowed || !current.grant) {
      callback({})
      return
    }
    const wantsAudio = Boolean(request.audioRequested) && current.request.systemAudio
    callback(wantsAudio ? { video: current.grant, audio: 'loopback' } : { video: current.grant })
  })

  // ---------- start ----------

  async function resolveTarget(request) {
    if (request.source.kind === 'region') {
      const result = await startRegionCapture({ preloadPath: overlayPreloadPath(), loadPage, mode: 'record' })
      if (result.canceled) return null
      const { source, display } = await findCaptureSource('display', String(result.displayId))
      const scale = result.imageWidth / display.bounds.width
      return {
        grant: source,
        display,
        crop: regionToFractions(result.rect, result.imageWidth, result.imageHeight),
        regionDip: {
          x: display.bounds.x + result.rect.x / scale,
          y: display.bounds.y + result.rect.y / scale,
          width: result.rect.width / scale,
          height: result.rect.height / scale
        },
        label: 'Region'
      }
    }
    const { source, display } = await findCaptureSource(request.source.kind, request.source.id)
    return { grant: source, display, crop: null, regionDip: null, label: source.name }
  }

  async function start(request) {
    const check = validateRecordingRequest(request)
    if (!check.ok) return fail('INVALID', check.error)
    if (current) return fail('BUSY', 'A recording is already in progress.')
    try {
      requireScreenAccess(getMainWindow)
    } catch (error) {
      return fail(error.code, error.message)
    }

    // The recording is written under user data first, so that drive must have room.
    const free = await freeSpace(app.getPath('userData'))
    if (free !== null && free < MIN_FREE_BYTES_TO_START) {
      return fail('DISK_FULL', 'There is less than 500 MB of free disk space. Free some space before recording.')
    }

    current = {
      request,
      session: null,
      recorder: null,
      hud: null,
      grant: null,
      segments: [],
      micMuted: false,
      hasMicrophone: false,
      hasSystemAudio: false,
      hasWebcam: false,
      webcamVisible: false,
      // Drawings map onto the display, so they are offered for full screen and region only.
      canAnnotate: Boolean(request.annotations) && request.source.kind !== 'window',
      annotating: false,
      overlay: null,
      cameraPreview: null,
      annotations: [],
      warnings: [],
      frame: null,
      stopping: null,
      begun: false,
      readyTimer: null
    }
    setState({ state: 'preparing', error: null, result: null, progress: null, countdown: null })

    const main = getMainWindow()
    if (main?.isVisible()) main.hide()
    // Always wait: the capture bar was hidden just above too.
    await wait(HIDE_DELAY_MS)

    try {
      const target = await resolveTarget(request)
      if (!target) {
        current = null
        setState({ state: 'idle' })
        showMain()
        return ok({ canceled: true })
      }
      current.target = target
      current.grant = target.grant
      current.session = await createSession({
        source: { kind: request.source.kind, label: target.label },
        preset: request.preset,
        microphone: Boolean(request.microphone),
        systemAudio: request.systemAudio
      })
      current.recorder = await openRecorderWindow()
      current.readyTimer = setTimeout(() => {
        if (state.state === 'preparing') failRecording('The recorder did not start in time. Try again.')
      }, RECORDER_READY_TIMEOUT_MS)
      return ok({ canceled: false, sessionId: current.session.id })
    } catch (error) {
      const message = error instanceof CaptureError ? error.message : `Could not start recording: ${error.message}`
      await failRecording(message)
      return fail(error.code ?? 'START_FAILED', message)
    }
  }

  async function failRecording(message) {
    const rec = current
    if (!rec) return
    clearTimeout(rec.readyTimer)
    closeWindow(rec.recorder)
    closeWindow(rec.hud)
    closeWindow(rec.overlay)
    closeWindow(rec.cameraPreview)
    if (rec.session) {
      await closeSessionFile(rec.session)
      // Nothing was recorded yet, so nothing is worth recovering.
      if (rec.session.bytes === 0) await removeSession(rec.session)
    }
    current = null
    setState({ state: 'error', error: message, countdown: null })
    showMain()
  }

  // ---------- recorder events ----------

  async function onRecorderReady(info) {
    const rec = current
    if (!rec || state.state !== 'preparing') return
    clearTimeout(rec.readyTimer)
    rec.hasMicrophone = Boolean(info.hasMicrophone)
    rec.hasSystemAudio = Boolean(info.hasSystemAudio)
    rec.hasWebcam = Boolean(info.hasWebcam)
    rec.webcamVisible = rec.hasWebcam
    rec.frame = { width: info.width, height: info.height }
    for (const warning of info.warnings ?? []) addWarning(warning)
    rec.hud = await openHud(rec.target)
    // The preview shows as soon as the bar does, so the user can check their face before recording starts.
    if (rec.hasWebcam && rec.request.webcam?.preview !== false) {
      await openCameraPreview(rec.target, rec.request.webcam.layout).catch((error) => console.warn('[recording] camera preview failed', error))
    }
    const delay = rec.request.startDelay ?? 0
    if (delay === 0) {
      // Waits for the Start button on the bar or the record shortcut.
      if (current === rec && !rec.stopping) setState({ state: 'ready' })
      return
    }
    for (let n = delay; n > 0; n -= 1) {
      if (current !== rec || rec.stopping || rec.begun) return
      setState({ state: 'countdown', countdown: n })
      await wait(1000)
    }
    if (current === rec) begin()
  }

  // Starts recording now: a click on Start, the record shortcut, or the end of the countdown.
  function begin() {
    const rec = current
    if (!rec || rec.stopping || rec.begun || !['ready', 'countdown'].includes(state.state)) return
    rec.begun = true
    sendToRecorder('start')
  }

  function onRecorderStatus(status) {
    const rec = current
    if (!rec || !status || typeof status.type !== 'string') return
    const now = Date.now()
    switch (status.type) {
      case 'ready':
        onRecorderReady(status)
        break
      case 'started':
        rec.segments.push({ start: now, end: null })
        updateSessionMeta(rec.session, { state: 'recording' }).catch(() => {})
        setState({ state: 'recording', countdown: null })
        break
      case 'paused': {
        const open = rec.segments.find((s) => s.end === null)
        if (open) open.end = now
        setState({ state: 'paused' })
        break
      }
      case 'resumed':
        rec.segments.push({ start: now, end: null })
        setState({ state: 'recording' })
        break
      case 'muted':
        rec.micMuted = Boolean(status.muted)
        setState({})
        break
      case 'webcam':
        rec.webcamVisible = Boolean(status.visible)
        showCameraPreview(rec.webcamVisible)
        setState({})
        break
      case 'warning':
        if (typeof status.message === 'string') addWarning(status.message.slice(0, 300))
        break
      case 'source-ended':
        if (BEFORE_RECORDING.includes(state.state)) {
          failRecording('The window or display you chose is no longer available, so nothing was recorded.')
          break
        }
        // The window closed or the display went away: keep what was recorded.
        addWarning('The recorded window or display is no longer available, so the recording was stopped and saved.')
        stop('stop')
        break
      case 'stopped':
        finalize(status)
        break
      case 'error':
        if (BEFORE_RECORDING.includes(state.state)) failRecording(String(status.message ?? 'The recorder could not start.').slice(0, 400))
        else {
          addWarning(String(status.message ?? 'The recorder reported an error.').slice(0, 300))
          stop('stop')
        }
        break
      default:
        break
    }
  }

  function sendToRecorder(command, value) {
    const recorder = current?.recorder
    if (recorder && !recorder.isDestroyed()) recorder.webContents.send(REC_IPC.recorderCommand, { command, value })
  }

  async function onChunk(bytes) {
    const rec = current
    if (!rec?.session) return
    await appendChunk(rec.session, bytes)
    if (rec.session.writeError && !rec.stopping) {
      addWarning(`Writing the recording failed (${rec.session.writeError.code ?? rec.session.writeError.message}). What was recorded so far is kept.`)
      stop('stop')
      return
    }
    if (rec.session.chunks % 15 === 0) {
      const free = await freeSpace(rec.session.dir)
      if (free !== null && free < MIN_FREE_BYTES_WHILE_RECORDING && !rec.stopping) {
        addWarning('Disk space is almost full, so the recording was stopped and saved.')
        stop('stop')
      }
    }
  }

  // ---------- stop and finalize ----------

  function stop(mode) {
    const rec = current
    if (!rec || rec.stopping) return
    rec.stopping = mode // 'stop' keeps the recording, 'cancel' throws it away
    const open = rec.segments.find((s) => s.end === null)
    if (open) open.end = Date.now()
    if (BEFORE_RECORDING.includes(state.state)) {
      // Nothing recorded yet.
      cancelEverything()
      return
    }
    sendToRecorder('stop')
    // If the recorder is gone or stuck, finalize what is on disk anyway.
    rec.stopTimer = setTimeout(() => finalize({ type: 'stopped', timedOut: true }), 15000)
  }

  async function cancelEverything() {
    const rec = current
    clearTimeout(rec.readyTimer)
    clearTimeout(rec.stopTimer)
    closeWindow(rec.recorder)
    closeWindow(rec.hud)
    closeWindow(rec.overlay)
    closeWindow(rec.cameraPreview)
    if (rec.session) {
      await closeSessionFile(rec.session)
      await removeSession(rec.session)
    }
    current = null
    setState({ state: 'idle', countdown: null })
    if (quitting) app.quit()
    else showMain()
  }

  async function finalize(status) {
    const rec = current
    if (!rec || rec.finalizing) return
    rec.finalizing = true
    clearTimeout(rec.stopTimer)
    if (rec.stopping === 'cancel') return cancelEverything()

    const durationMs = activeDuration(rec.segments, Date.now())
    const hasAudio = rec.hasMicrophone || rec.hasSystemAudio
    if (status?.width && status?.height) rec.frame = { width: status.width, height: status.height }
    closeWindow(rec.hud)
    rec.hud = null
    closeWindow(rec.overlay)
    rec.overlay = null
    closeWindow(rec.cameraPreview)
    rec.cameraPreview = null
    setState({ state: 'finalizing', progress: 0 })
    showMain()

    try {
      await closeSessionFile(rec.session)
      closeWindow(rec.recorder)
      rec.recorder = null
      if (rec.session.bytes === 0) throw new Error('No video data was recorded.')
      await updateSessionMeta(rec.session, { state: 'finalizing', durationMs })
      const result = await produceOutput({
        webmPath: rec.session.webmPath,
        dir: rec.session.dir,
        preset: rec.request.preset,
        hasAudio,
        durationMs,
        frame: rec.frame,
        startedAt: rec.session.meta.startedAt,
        onProgress: (progress) => setState({ progress })
      })
      await removeSession(rec.session)
      const warnings = rec.warnings
      current = null
      state = { state: 'idle' }
      setState({ state: 'done', progress: null, result: { ...result, warnings } })
    } catch (error) {
      console.error('[recording] finalize failed', error)
      // The session folder is kept so the recording can be recovered on next launch.
      current = null
      setState({ state: 'error', progress: null, error: `The recording could not be finished: ${error.message} It will be offered for recovery.` })
    }
    if (quitting) app.quit()
  }

  // Makes the final file in the save folder and records it in the library.
  async function produceOutput({ webmPath, dir, preset, hasAudio, durationMs, frame, startedAt, onProgress }) {
    const ffmpeg = await findFfmpeg()
    const date = startedAt ? new Date(startedAt) : new Date()
    let path
    let info = { durationMs, width: frame?.width ?? null, height: frame?.height ?? null }
    let format = 'webm'
    let note = null
    if (ffmpeg) {
      const temp = join(dir, 'output.mp4')
      info = await convertToMp4({ ffmpeg, input: webmPath, output: temp, preset, hasAudio, durationMs, onProgress })
      path = await placeInFolder(temp, getSaveFolder(), recordingFileName('mp4', date))
      format = 'mp4'
    } else {
      note = 'Saved as WebM because this build does not include FFmpeg yet, so MP4 export is unavailable.'
      path = await placeInFolder(webmPath, getSaveFolder(), recordingFileName('webm', date))
    }
    const { size } = await stat(path)
    const entry = {
      path,
      name: basename(path),
      kind: 'recording',
      format,
      durationMs: info.durationMs ?? durationMs,
      width: info.width,
      height: info.height,
      hasAudio,
      bytes: size,
      createdAt: new Date().toISOString(),
      note
    }
    await addToLibrary(entry)
    await addRecent(entry)
    return entry
  }

  // ---------- recovery (REC-10) ----------

  async function recover(id) {
    if (current) throw new Error('Finish the current recording first.')
    const found = (await listRecoverable()).find((item) => item.id === id)
    if (!found) throw new Error('That recording is no longer available.')
    const ffmpeg = await findFfmpeg()
    let durationMs = null
    let frame = null
    let hasAudio = false
    if (ffmpeg) {
      const info = await probe(ffmpeg.path, join(found.dir, 'capture.webm'))
      durationMs = info.durationMs
      frame = { width: info.width, height: info.height }
      hasAudio = info.hasAudio
    }
    setState({ state: 'finalizing', progress: 0, error: null, result: null })
    try {
      const result = await produceOutput({
        webmPath: join(found.dir, 'capture.webm'),
        dir: found.dir,
        preset: found.preset,
        hasAudio,
        durationMs,
        frame,
        startedAt: found.startedAt,
        onProgress: (progress) => setState({ progress })
      })
      await removeSession(found.dir)
      setState({ state: 'done', progress: null, result: { ...result, recovered: true, warnings: [] } })
      return result
    } catch (error) {
      setState({ state: 'error', progress: null, error: `Recovery failed: ${error.message}` })
      throw error
    }
  }

  // ---------- IPC ----------

  const isMainSender = (event) => {
    const main = getMainWindow()
    return Boolean(main) && event.sender === main.webContents && event.senderFrame === event.sender.mainFrame
  }
  const isRecorderSender = (event) => Boolean(current?.recorder) && !current.recorder.isDestroyed() && event.sender === current.recorder.webContents
  const isHudSender = (event) => Boolean(current?.hud) && !current.hud.isDestroyed() && event.sender === current.hud.webContents

  const handle = (channel, allow, handler) => {
    ipcMain.handle(channel, async (event, ...args) => {
      if (!allow(event)) return fail('FORBIDDEN', 'Request from an unexpected window.')
      try {
        return await handler(event, ...args)
      } catch (error) {
        console.error(`[recording] ${channel} failed`, error)
        return fail(error.code ?? 'INTERNAL', error.message || 'Something went wrong.')
      }
    })
  }

  async function knownRecording(path) {
    const known = (await readLibrary()).some((item) => item.path === path)
    if (!known) throw new Error('Unknown file.')
    try {
      await stat(path)
    } catch {
      throw new Error('The file was moved or deleted.')
    }
  }

  function command(cmd) {
    if (!REC_COMMANDS.includes(cmd)) return fail('INVALID', 'Unknown command.')
    if (!current) return fail('IDLE', 'Nothing is being recorded.')
    if (cmd === 'start') begin()
    else if (cmd === 'stop' || cmd === 'cancel') stop(cmd)
    else if (cmd === 'pause' && state.state === 'recording') sendToRecorder('pause')
    else if (cmd === 'resume' && state.state === 'paused') sendToRecorder('resume')
    else if (cmd === 'mute' || cmd === 'unmute') sendToRecorder('mute', cmd === 'mute')
    else if (cmd === 'webcam-on' || cmd === 'webcam-off') sendToRecorder('webcam', cmd === 'webcam-on')
    else if (cmd === 'annotate' && ['recording', 'paused'].includes(state.state)) setAnnotating(!current.annotating)
    return ok({})
  }

  handle(REC_IPC.support, isMainSender, async () => {
    const ffmpeg = await findFfmpeg()
    return ok({
      platform: process.platform,
      systemAudio: systemAudioSupport(process.platform, release()),
      mp4: ffmpeg ? { available: true, encoder: ffmpeg.encoder } : { available: false, encoder: null },
      gif: Boolean(ffmpeg?.gif),
      presets: Object.values(RECORDING_PRESETS)
    })
  })

  handle(REC_IPC.askMicrophone, isMainSender, async () => {
    if (process.platform !== 'darwin') return ok({ granted: true })
    return ok({ granted: await systemPreferences.askForMediaAccess('microphone') })
  })

  handle(REC_IPC.askCamera, isMainSender, async () => {
    if (process.platform !== 'darwin') return ok({ granted: true })
    return ok({ granted: await systemPreferences.askForMediaAccess('camera') })
  })

  handle(REC_IPC.start, isMainSender, (_event, request) => start(request))
  handle(REC_IPC.getState, isMainSender, () => ok(publicState()))
  handle(REC_IPC.command, isMainSender, (_event, cmd) => {
    // The main window may also clear a finished result or an error.
    if (cmd === 'dismiss') {
      if (!current) setState({ state: 'idle', result: null, error: null })
      return ok({})
    }
    return command(cmd)
  })
  handle(REC_IPC.hudCommand, isHudSender, (_event, cmd) => command(cmd))
  handle(REC_IPC.hudGetState, isHudSender, () => ok(publicState()))

  const library = createLibrary({
    isBusy: () => Boolean(current),
    onExportProgress: (payload) => {
      const main = getMainWindow()
      if (main && !main.isDestroyed()) main.webContents.send(REC_IPC.exportProgress, payload)
    }
  })
  const text = (value) => (typeof value === 'string' ? value : '')
  handle(REC_IPC.library, isMainSender, async () => ok(await library.list()))
  handle(REC_IPC.rename, isMainSender, async (_event, path, name) => ok(await library.rename(text(path), name)))
  handle(REC_IPC.trash, isMainSender, async (_event, path) => ok(await library.trash(text(path))))
  handle(REC_IPC.forget, isMainSender, async (_event, path) => ok(await library.forget(text(path))))
  handle(REC_IPC.exportFile, isMainSender, async (_event, path, presetId) => ok(await library.exportRecording(text(path), text(presetId))))
  handle(REC_IPC.openFile, isMainSender, async (_event, path) => {
    await knownRecording(path)
    const message = await shell.openPath(path)
    return message ? fail('OPEN_FAILED', message) : ok({})
  })
  handle(REC_IPC.showFile, isMainSender, async (_event, path) => {
    await knownRecording(path)
    shell.showItemInFolder(path)
    return ok({})
  })
  handle(REC_IPC.recoverList, isMainSender, async () => ok(await listRecoverable(current?.session ? [current.session.id] : [])))
  handle(REC_IPC.recover, isMainSender, async (_event, id) => {
    if (!isSessionId(id)) return fail('INVALID', 'Unknown recording.')
    return ok(await recover(id))
  })
  handle(REC_IPC.discardRecovered, isMainSender, async (_event, id) => {
    if (!isSessionId(id) || current?.session?.id === id) return fail('INVALID', 'Unknown recording.')
    const found = (await listRecoverable()).find((item) => item.id === id)
    if (found) await removeSession(found.dir)
    return ok({})
  })

  handle(REC_IPC.recorderConfig, isRecorderSender, async () => {
    const webcam = current.request.webcam
    const background = webcam?.background ?? 'none'
    // The user's own picture is read here and sent as bytes; the recorder has no file access.
    const picture = webcam && background === 'custom' ? await readCameraBackground() : null
    const preset = RECORDING_PRESETS[current.request.preset]
    const display = current.target.display
    return ok({
      crop: current.target.crop,
      frameSize: display ? { width: Math.round(display.bounds.width * display.scaleFactor), height: Math.round(display.bounds.height * display.scaleFactor) } : null,
      fps: preset.fps,
      // The intermediate WebM is kept generous; the MP4 step sets the final size.
      videoBitsPerSecond: Math.round(preset.videoKbps * 1000 * 1.5),
      microphone: current.request.microphone ? { deviceId: current.request.microphone.deviceId } : null,
      webcam: webcam ? { deviceId: webcam.deviceId, layout: webcam.layout, background, picture } : null,
      annotations: current.canAnnotate,
      systemAudio: current.request.systemAudio && systemAudioSupport(process.platform, release()).available
    })
  })
  const isCameraPreviewSender = (event) =>
    Boolean(current?.cameraPreview) && !current.cameraPreview.isDestroyed() && event.sender === current.cameraPreview.webContents
  handle(REC_IPC.cameraPreviewConfig, isCameraPreviewSender, () => {
    const webcam = current.request.webcam
    return ok({ deviceId: webcam.deviceId, layout: webcam.layout })
  })
  handle(REC_IPC.recorderChunk, isRecorderSender, async (_event, bytes) => {
    await onChunk(bytes)
    return ok({})
  })
  handle(REC_IPC.recorderStatus, isRecorderSender, (_event, status) => {
    onRecorderStatus(status)
    return ok({})
  })

  // Audio levels go straight to the HUD, without the full state broadcast.
  ipcMain.on(REC_IPC.recorderLevels, (event, levels) => {
    if (!isRecorderSender(event) || !current?.hud || current.hud.isDestroyed()) return
    const clean = {}
    for (const key of ['microphone', 'system']) if (Number.isFinite(levels?.[key])) clean[key] = Math.min(1, Math.max(0, levels[key]))
    current.hud.webContents.send(REC_IPC.hudLevels, clean)
  })

  const isOverlaySender = (event) => Boolean(current?.overlay) && !current.overlay.isDestroyed() && event.sender === current.overlay.webContents
  handle(REC_IPC.annotateContext, isOverlaySender, () => {
    const { display, regionDip } = current.target
    return ok({
      width: display.bounds.width,
      height: display.bounds.height,
      // The recorded region in overlay coordinates, shown as a guide.
      region: regionDip ? { x: regionDip.x - display.bounds.x, y: regionDip.y - display.bounds.y, width: regionDip.width, height: regionDip.height } : null,
      annotating: current.annotating
    })
  })
  handle(REC_IPC.annotateUpdate, isOverlaySender, (_event, objects) => {
    const { display } = current.target
    current.annotations = sanitizeAnnotations(objects)
    sendToRecorder('annotations', { objects: current.annotations, space: { width: display.bounds.width, height: display.bounds.height } })
    return ok({ count: current.annotations.length })
  })
  handle(REC_IPC.annotateDone, isOverlaySender, async () => {
    await setAnnotating(false)
    return ok({})
  })

  return {
    isRecording: () => Boolean(current),
    isPaused: () => state.state === 'paused',
    isWaitingToStart: () => state.state === 'ready',
    command,
    isRecorderContents: (webContents) => Boolean(current?.recorder) && !current.recorder.isDestroyed() && current.recorder.webContents === webContents,
    isCameraPreviewContents: (webContents) =>
      Boolean(current?.cameraPreview) && !current.cameraPreview.isDestroyed() && current.cameraPreview.webContents === webContents,
    // On quit, stop and save instead of losing the recording.
    stopForQuit() {
      if (!current) return false
      quitting = true
      if (!current.stopping) stop('stop')
      return true
    }
  }
}
