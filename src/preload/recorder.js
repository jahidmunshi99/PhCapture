import { contextBridge, ipcRenderer } from 'electron'
import { REC_IPC } from '@shared/ipc.js'

// The hidden recorder window can read its settings, send recorded data and
// status, and receive start/pause/resume/stop/mute commands. Nothing else.
contextBridge.exposeInMainWorld('phcaptureRecorder', {
  getConfig: () => ipcRenderer.invoke(REC_IPC.recorderConfig),
  sendChunk: (bytes) => ipcRenderer.invoke(REC_IPC.recorderChunk, bytes),
  sendStatus: (status) => ipcRenderer.invoke(REC_IPC.recorderStatus, status),
  sendLevels: (levels) => ipcRenderer.send(REC_IPC.recorderLevels, levels),
  onCommand: (callback) => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on(REC_IPC.recorderCommand, listener)
    return () => ipcRenderer.removeListener(REC_IPC.recorderCommand, listener)
  }
})
