import { contextBridge, ipcRenderer } from 'electron'
import { IPC, TOOLBAR_IPC } from '@shared/ipc.js'

// The capture bar can only start one of its own actions and read the theme and the shortcuts for its tooltips.
contextBridge.exposeInMainWorld('phcaptureToolbar', {
  getState: () => ipcRenderer.invoke(TOOLBAR_IPC.getState),
  run: (action) => ipcRenderer.invoke(TOOLBAR_IPC.action, action),
  onSettings: (callback) => {
    const listener = (_event, settings) => callback({ theme: settings.theme, shortcuts: settings.shortcuts })
    ipcRenderer.on(IPC.settingsChanged, listener)
    return () => ipcRenderer.removeListener(IPC.settingsChanged, listener)
  }
})
