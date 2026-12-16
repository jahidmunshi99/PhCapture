// Builds the application menu. macOS gets the standard app menu first; Windows
// keeps the File/Edit/View/Window/Help order users expect.

export function buildMenuTemplate({ platform, appName, onNavigate, isDev }) {
  const isMac = platform === 'darwin'
  const settingsItem = {
    label: isMac ? 'Settings…' : 'Settings',
    accelerator: 'CmdOrCtrl+,',
    click: () => onNavigate('settings')
  }

  const template = []
  if (isMac) {
    template.push({
      label: appName,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        settingsItem,
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    })
  }

  template.push({
    label: 'File',
    submenu: [
      { label: 'Home', accelerator: 'CmdOrCtrl+1', click: () => onNavigate('home') },
      { label: 'Recordings', accelerator: 'CmdOrCtrl+2', click: () => onNavigate('recordings') },
      ...(isMac ? [] : [{ type: 'separator' }, settingsItem]),
      { type: 'separator' },
      isMac ? { role: 'close' } : { role: 'quit' }
    ]
  })

  template.push({ role: 'editMenu' })

  const viewItems = [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }]
  if (isDev) viewItems.push({ type: 'separator' }, { role: 'reload' }, { role: 'toggleDevTools' })
  template.push({ label: 'View', submenu: viewItems })

  template.push({ role: 'windowMenu' })
  template.push({
    role: 'help',
    submenu: [{ label: 'Project on GitHub', click: () => onNavigate('external:github') }]
  })
  return template
}
