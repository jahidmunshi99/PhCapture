import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc.js'

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.removeListener(channel, listener)
}

// The complete API the interface can use. Each call is validated in the main process.
contextBridge.exposeInMainWorld('phcapture', {
  app: {
    getInfo: () => ipcRenderer.invoke(IPC.appInfo),
    onNavigate: (callback) => subscribe(IPC.navigate, callback)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet),
    update: (patch) => ipcRenderer.invoke(IPC.settingsUpdate, patch),
    chooseSaveFolder: () => ipcRenderer.invoke(IPC.chooseSaveFolder),
    resetSaveFolder: () => ipcRenderer.invoke(IPC.resetSaveFolder),
    onChange: (callback) => subscribe(IPC.settingsChanged, callback)
  },
  files: {
    openSaveFolder: () => ipcRenderer.invoke(IPC.openSaveFolder)
  },
  permissions: {
    get: () => ipcRenderer.invoke(IPC.permissionsGet),
    openSettings: (kind) => ipcRenderer.invoke(IPC.permissionsOpenSettings, kind)
  }
})
