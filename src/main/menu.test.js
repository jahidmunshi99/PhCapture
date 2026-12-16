// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { buildMenuTemplate } from './menu.js'

const labels = (template) => template.map((m) => m.label ?? m.role)

describe('buildMenuTemplate', () => {
  it('starts with the app menu on macOS', () => {
    const t = buildMenuTemplate({ platform: 'darwin', appName: 'PhCapture', onNavigate: vi.fn(), isDev: false })
    expect(labels(t)).toEqual(['PhCapture', 'File', 'editMenu', 'View', 'windowMenu', 'help'])
  })

  it('puts Settings and Quit in the File menu on Windows', () => {
    const t = buildMenuTemplate({ platform: 'win32', appName: 'PhCapture', onNavigate: vi.fn(), isDev: false })
    expect(labels(t)[0]).toBe('File')
    const file = t[0].submenu
    expect(file.some((i) => i.label === 'Settings')).toBe(true)
    expect(file.at(-1).role).toBe('quit')
  })

  it('only shows developer tools in development', () => {
    const view = (isDev) =>
      buildMenuTemplate({ platform: 'win32', appName: 'PhCapture', onNavigate: vi.fn(), isDev }).find((m) => m.label === 'View').submenu
    expect(view(false).some((i) => i.role === 'toggleDevTools')).toBe(false)
    expect(view(true).some((i) => i.role === 'toggleDevTools')).toBe(true)
  })

  it('navigates from the Settings item', () => {
    const onNavigate = vi.fn()
    const t = buildMenuTemplate({ platform: 'win32', appName: 'PhCapture', onNavigate, isDev: false })
    t[0].submenu.find((i) => i.label === 'Settings').click()
    expect(onNavigate).toHaveBeenCalledWith('settings')
  })
})
