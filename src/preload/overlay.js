import { contextBridge, ipcRenderer } from 'electron'
import { CAPTURE_IPC } from '@shared/ipc.js'

// The region overlay can only read its frozen image and confirm or cancel.
contextBridge.exposeInMainWorld('phcaptureOverlay', {
  getContext: () => ipcRenderer.invoke(CAPTURE_IPC.overlayContext),
  confirm: (selection) => ipcRenderer.invoke(CAPTURE_IPC.overlayConfirm, selection),
  cancel: () => ipcRenderer.invoke(CAPTURE_IPC.overlayCancel)
})
