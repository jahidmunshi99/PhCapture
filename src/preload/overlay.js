import { contextBridge, ipcRenderer } from 'electron'
import { CAPTURE_IPC } from '@shared/ipc.js'

// The region and color overlays can only read their frozen image, and confirm, pick or cancel.
contextBridge.exposeInMainWorld('phcaptureOverlay', {
  getContext: () => ipcRenderer.invoke(CAPTURE_IPC.overlayContext),
  confirm: (selection) => ipcRenderer.invoke(CAPTURE_IPC.overlayConfirm, selection),
  pickColor: (pixel) => ipcRenderer.invoke(CAPTURE_IPC.overlayPickColor, pixel),
  cancel: () => ipcRenderer.invoke(CAPTURE_IPC.overlayCancel)
})
