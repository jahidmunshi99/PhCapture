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

export const CAPTURE_IPC = {
  listDisplays: 'capture:list-displays',
  listWindows: 'capture:list-windows',
  fullScreen: 'capture:full-screen',
  window: 'capture:window',
  region: 'capture:region',
  getImage: 'capture:get-image',
  save: 'screenshot:save',
  copy: 'screenshot:copy',
  recentList: 'recent:list',
  recentShow: 'recent:show-in-folder',
  overlayContext: 'overlay:get-context',
  overlayConfirm: 'overlay:confirm',
  overlayCancel: 'overlay:cancel'
}
