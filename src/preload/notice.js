import { contextBridge, ipcRenderer } from 'electron'
import { NOTICE_IPC } from '@shared/ipc.js'

// The small "color copied" message only receives what to show.
contextBridge.exposeInMainWorld('phcaptureNotice', {
  onShow: (callback) => ipcRenderer.on(NOTICE_IPC.show, (_event, payload) => callback(payload))
})
