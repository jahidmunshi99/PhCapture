// IPC channel names. Every channel has a handler in src/main/ipc.js and a
// matching named function in src/preload/index.js; nothing else is exposed.
export const IPC = {
  appInfo: 'app:get-info',
  settingsGet: 'settings:get',
  settingsUpdate: 'settings:update',
  settingsChanged: 'settings:changed',
  chooseSaveFolder: 'settings:choose-save-folder',
  resetSaveFolder: 'settings:reset-save-folder',
  openSaveFolder: 'files:open-save-folder',
  permissionsGet: 'permissions:get',
  permissionsOpenSettings: 'permissions:open-settings',
  navigate: 'app:navigate'
}

export const PAGES = ['home', 'capture', 'recordings', 'settings']
export const PERMISSION_KINDS = ['screen', 'microphone', 'camera']
