import { contextBridge, ipcRenderer } from 'electron'
import { REC_IPC } from '@shared/ipc.js'

// The recording HUD shows the state and sends start/pause/resume/mute/stop.
contextBridge.exposeInMainWorld('phcaptureHud', {
  command: (cmd) => ipcRenderer.invoke(REC_IPC.hudCommand, cmd),
  getState: () => ipcRenderer.invoke(REC_IPC.hudGetState),
  onLevels: (callback) => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on(REC_IPC.hudLevels, listener)
    return () => ipcRenderer.removeListener(REC_IPC.hudLevels, listener)
  },
  onState: (callback) => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on(REC_IPC.state, listener)
    return () => ipcRenderer.removeListener(REC_IPC.state, listener)
  }
})
