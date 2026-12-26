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
  // macOS Screen Recording help: event to the main window, reset, restart
  screenAccessHelp: 'permissions:screen-help',
  screenAccessReset: 'permissions:screen-reset',
  relaunch: 'app:relaunch',
  navigate: 'app:navigate',
  showWindow: 'app:show-window',
  openNotices: 'app:open-notices',
  // Camera background picture (Phase 5)
  chooseCameraBackground: 'camera:choose-background',
  getCameraBackground: 'camera:get-background',
  // Global shortcuts (Phase 5)
  shortcutsStatus: 'shortcuts:status',
  shortcutsChanged: 'shortcuts:changed', // event to the main window
  shortcutsEditing: 'shortcuts:editing', // pauses shortcuts while one is being changed
  shortcutTriggered: 'shortcuts:triggered', // event to the main window
  shortcutsReady: 'shortcuts:ready', // the main window can run actions now
  // Updates (Phase 5)
  updateGetState: 'update:get-state',
  updateCheck: 'update:check',
  updateDownload: 'update:download',
  updateInstall: 'update:install',
  updateState: 'update:state', // event to the main window
  // Diagnostics (Phase 5): made on request, previewed, then copied or saved
  diagnosticsCreate: 'diagnostics:create',
  diagnosticsCopy: 'diagnostics:copy',
  diagnosticsSave: 'diagnostics:save'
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
  overlayCancel: 'overlay:cancel',
  overlayPickColor: 'overlay:pick-color'
}

// Capture bar
export const TOOLBAR_IPC = {
  getState: 'toolbar:get-state',
  action: 'toolbar:action',
  // Main window: is the bar on the screen, and show or hide it for now
  getOpen: 'toolbar:get-open',
  setOpen: 'toolbar:set-open',
  openChanged: 'toolbar:open-changed' // event to the main window
}

// The short message after picking a color
export const NOTICE_IPC = {
  show: 'notice:show' // event to the message window
}

export const REC_IPC = {
  // Main window
  support: 'rec:support',
  askMicrophone: 'rec:ask-microphone',
  askCamera: 'rec:ask-camera',
  start: 'rec:start',
  command: 'rec:command',
  getState: 'rec:get-state',
  state: 'rec:state', // event to the main window and the HUD
  library: 'rec:library',
  openFile: 'rec:open-file',
  showFile: 'rec:show-file',
  recoverList: 'rec:recover-list',
  recover: 'rec:recover',
  discardRecovered: 'rec:discard-recovered',
  rename: 'rec:rename',
  trash: 'rec:trash',
  forget: 'rec:forget',
  exportFile: 'rec:export',
  exportProgress: 'rec:export-progress', // event to the main window
  // Hidden recorder window
  recorderConfig: 'recorder:get-config',
  recorderChunk: 'recorder:chunk',
  recorderStatus: 'recorder:status',
  recorderCommand: 'recorder:command', // event to the recorder
  recorderLevels: 'recorder:levels', // one-way, about 10 per second
  // Recording HUD
  hudCommand: 'hud:command',
  hudGetState: 'hud:get-state',
  hudLevels: 'hud:levels', // event to the HUD
  // Annotation overlay (drawing on the screen while recording)
  annotateContext: 'annotate:get-context',
  annotateUpdate: 'annotate:update',
  annotateDone: 'annotate:done',
  annotateState: 'annotate:state', // event to the overlay
  cameraPreviewConfig: 'camera-preview:get-config'
}

// Commands the main window or the HUD may send while recording.
// 'start' begins a recording that is waiting or counting down.
export const REC_COMMANDS = ['start', 'pause', 'resume', 'stop', 'cancel', 'mute', 'unmute', 'annotate', 'webcam-on', 'webcam-off']
