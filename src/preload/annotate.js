import { contextBridge, ipcRenderer } from 'electron'
import { REC_IPC } from '@shared/ipc.js'

// The annotation overlay can read its layout, send its drawings and say when
// drawing mode ends. Nothing else.
contextBridge.exposeInMainWorld('phcaptureAnnotate', {
  getContext: () => ipcRenderer.invoke(REC_IPC.annotateContext),
  update: (objects) => ipcRenderer.invoke(REC_IPC.annotateUpdate, objects),
  done: () => ipcRenderer.invoke(REC_IPC.annotateDone),
  onState: (callback) => {
    const listener = (_event, payload) => callback(payload)
    ipcRenderer.on(REC_IPC.annotateState, listener)
    return () => ipcRenderer.removeListener(REC_IPC.annotateState, listener)
  }
})
