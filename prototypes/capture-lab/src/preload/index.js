import { contextBridge, ipcRenderer } from 'electron'

// The only operations the Lab UI can ask the main process for.
contextBridge.exposeInMainWorld('lab', {
  getEnvironment: () => ipcRenderer.invoke('lab:get-environment'),
  listSources: (types) => ipcRenderer.invoke('lab:list-sources', { types }),
  selectSource: (sourceId) => ipcRenderer.invoke('lab:select-source', sourceId),
  saveFile: (testId, extension, data) =>
    ipcRenderer.invoke('lab:save-file', { testId, extension, data }),
  openFolder: () => ipcRenderer.invoke('lab:open-folder'),
  openPrivacySettings: (kind) => ipcRenderer.invoke('lab:open-privacy-settings', kind)
})
