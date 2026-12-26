import { contextBridge, ipcRenderer } from 'electron'
import { CAPTURE_IPC, IPC, REC_IPC, TOOLBAR_IPC } from '@shared/ipc.js'

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

// The complete API the interface can use. Each call is validated in the main process.
contextBridge.exposeInMainWorld('phcapture', {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC.appInfo),
    onNavigate: (callback) => subscribe(IPC.navigate, callback),
    openNotices: () => ipcRenderer.invoke(IPC.openNotices),
    showWindow: () => ipcRenderer.invoke(IPC.showWindow)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet),
    update: (patch) => ipcRenderer.invoke(IPC.settingsUpdate, patch),
    chooseSaveFolder: () => ipcRenderer.invoke(IPC.chooseSaveFolder),
    resetSaveFolder: () => ipcRenderer.invoke(IPC.resetSaveFolder),
    onChange: (callback) => subscribe(IPC.settingsChanged, callback)
  },
  camera: {
    chooseBackground: () => ipcRenderer.invoke(IPC.chooseCameraBackground),
    getBackground: () => ipcRenderer.invoke(IPC.getCameraBackground)
  },
  shortcuts: {
    status: () => ipcRenderer.invoke(IPC.shortcutsStatus),
    setEditing: (editing) => ipcRenderer.invoke(IPC.shortcutsEditing, editing),
    onChange: (callback) => subscribe(IPC.shortcutsChanged, callback),
    onTriggered: (callback) => subscribe(IPC.shortcutTriggered, callback),
    ready: () => ipcRenderer.invoke(IPC.shortcutsReady)
  },
  toolbar: {
    isOpen: () => ipcRenderer.invoke(TOOLBAR_IPC.getOpen),
    setOpen: (open) => ipcRenderer.invoke(TOOLBAR_IPC.setOpen, open),
    onChange: (callback) => subscribe(TOOLBAR_IPC.openChanged, callback)
  },
  updates: {
    getState: () => ipcRenderer.invoke(IPC.updateGetState),
    check: () => ipcRenderer.invoke(IPC.updateCheck),
    download: () => ipcRenderer.invoke(IPC.updateDownload),
    install: () => ipcRenderer.invoke(IPC.updateInstall),
    onState: (callback) => subscribe(IPC.updateState, callback)
  },
  diagnostics: {
    create: (renderer) => ipcRenderer.invoke(IPC.diagnosticsCreate, renderer),
    copy: () => ipcRenderer.invoke(IPC.diagnosticsCopy),
    save: () => ipcRenderer.invoke(IPC.diagnosticsSave)
  },
  files: {
    openSaveFolder: () => ipcRenderer.invoke(IPC.openSaveFolder)
  },
  permissions: {
    get: () => ipcRenderer.invoke(IPC.permissionsGet),
    openSettings: (kind) => ipcRenderer.invoke(IPC.permissionsOpenSettings, kind),
    resetScreen: () => ipcRenderer.invoke(IPC.screenAccessReset),
    relaunch: () => ipcRenderer.invoke(IPC.relaunch),
    onScreenHelp: (callback) => subscribe(IPC.screenAccessHelp, callback)
  },
  capture: {
    listDisplays: () => ipcRenderer.invoke(CAPTURE_IPC.listDisplays),
    listWindows: () => ipcRenderer.invoke(CAPTURE_IPC.listWindows),
    fullScreen: (displayId) => ipcRenderer.invoke(CAPTURE_IPC.fullScreen, displayId),
    window: (sourceId) => ipcRenderer.invoke(CAPTURE_IPC.window, sourceId),
    region: () => ipcRenderer.invoke(CAPTURE_IPC.region),
    getImage: (captureId) => ipcRenderer.invoke(CAPTURE_IPC.getImage, captureId)
  },
  screenshot: {
    save: (request) => ipcRenderer.invoke(CAPTURE_IPC.save, request),
    copy: (bytes) => ipcRenderer.invoke(CAPTURE_IPC.copy, bytes)
  },
  recording: {
    support: () => ipcRenderer.invoke(REC_IPC.support),
    askMicrophone: () => ipcRenderer.invoke(REC_IPC.askMicrophone),
    askCamera: () => ipcRenderer.invoke(REC_IPC.askCamera),
    start: (request) => ipcRenderer.invoke(REC_IPC.start, request),
    command: (cmd) => ipcRenderer.invoke(REC_IPC.command, cmd),
    getState: () => ipcRenderer.invoke(REC_IPC.getState),
    onState: (callback) => subscribe(REC_IPC.state, callback),
    library: () => ipcRenderer.invoke(REC_IPC.library),
    openFile: (path) => ipcRenderer.invoke(REC_IPC.openFile, path),
    showFile: (path) => ipcRenderer.invoke(REC_IPC.showFile, path),
    recoverList: () => ipcRenderer.invoke(REC_IPC.recoverList),
    recover: (id) => ipcRenderer.invoke(REC_IPC.recover, id),
    discardRecovered: (id) => ipcRenderer.invoke(REC_IPC.discardRecovered, id),
    rename: (path, name) => ipcRenderer.invoke(REC_IPC.rename, path, name),
    trash: (path) => ipcRenderer.invoke(REC_IPC.trash, path),
    forget: (path) => ipcRenderer.invoke(REC_IPC.forget, path),
    exportFile: (path, presetId) => ipcRenderer.invoke(REC_IPC.exportFile, path, presetId),
    onExportProgress: (callback) => subscribe(REC_IPC.exportProgress, callback)
  },
  recent: {
    list: () => ipcRenderer.invoke(CAPTURE_IPC.recentList),
    showInFolder: (path) => ipcRenderer.invoke(CAPTURE_IPC.recentShow, path)
  }
})
