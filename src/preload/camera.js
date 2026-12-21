import { contextBridge, ipcRenderer } from 'electron'
import { REC_IPC } from '@shared/ipc.js'

// The on-screen camera preview can only read which camera to show and how.
contextBridge.exposeInMainWorld('phcaptureCamera', {
  getConfig: () => ipcRenderer.invoke(REC_IPC.cameraPreviewConfig)
})
