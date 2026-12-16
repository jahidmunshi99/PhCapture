import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App.jsx'

const baseSettings = {
  version: 1,
  theme: 'dark',
  screenshotFormat: 'png',
  saveFolder: null,
  launchAtLogin: false,
  resolvedSaveFolder: '/Users/test/Movies/PhCapture'
}

let settings
let changeListener

beforeEach(() => {
  settings = { ...baseSettings }
  document.documentElement.dataset.theme = 'dark'
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  window.phcapture = {
    app: {
      getInfo: vi.fn().mockResolvedValue({ ok: true, data: { version: '0.1.0', platform: 'darwin', arch: 'arm64', electron: '45.7.0' } }),
      onNavigate: vi.fn(() => () => {})
    },
    settings: {
      get: vi.fn(async () => ({ ok: true, data: settings })),
      update: vi.fn(async (patch) => {
        settings = { ...settings, ...patch }
        return { ok: true, data: settings }
      }),
      chooseSaveFolder: vi.fn(),
      resetSaveFolder: vi.fn(),
      onChange: vi.fn((listener) => {
        changeListener = listener
        return () => {}
      })
    },
    files: { openSaveFolder: vi.fn().mockResolvedValue({ ok: true, data: {} }) },
    permissions: {
      get: vi.fn().mockResolvedValue({ ok: true, data: { screen: 'denied', microphone: 'granted', camera: 'not-determined' } }),
      openSettings: vi.fn().mockResolvedValue({ ok: true, data: {} })
    },
    capture: {
      listDisplays: vi.fn().mockResolvedValue({ ok: true, data: [{ id: 1, name: 'Built-in (main) · 3024 × 1964', primary: true }] }),
      listWindows: vi.fn().mockResolvedValue({ ok: true, data: [{ id: 'window:1', name: 'Notes', thumbnail: null }] }),
      fullScreen: vi.fn().mockResolvedValue({ ok: true, data: { captureId: 'c1', width: 3024, height: 1964, title: 'Built-in' } }),
      window: vi.fn().mockResolvedValue({ ok: true, data: { captureId: 'c2', width: 800, height: 600, title: 'Notes' } }),
      region: vi.fn().mockResolvedValue({ ok: true, data: { canceled: true } }),
      getImage: vi.fn().mockResolvedValue({ ok: false, error: { message: 'This capture is no longer available.' } })
    },
    screenshot: { save: vi.fn(), copy: vi.fn() },
    recent: {
      list: vi.fn().mockResolvedValue({ ok: true, data: [] }),
      showInFolder: vi.fn()
    }
  }
})

describe('App shell', () => {
  it('opens on Home with screenshot tools on and recording still marked as coming', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Full screen/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Record' })).toBeDisabled()
    expect(await screen.findByText('No captures yet')).toBeInTheDocument()
  })

  it('captures the only display straight away and opens the editor', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Full screen/ }))
    expect(window.phcapture.capture.fullScreen).toHaveBeenCalledWith(1)
    expect(await screen.findByRole('heading', { name: 'Built-in' })).toBeInTheDocument()
    expect(screen.getByText('3024 × 1964 px')).toBeInTheDocument()
    expect(await screen.findByText(/no longer available/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Home/ }))
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument()
  })

  it('asks which display to use when there are several', async () => {
    window.phcapture.capture.listDisplays.mockResolvedValue({
      ok: true,
      data: [
        { id: 1, name: 'Built-in (main) · 3024 × 1964', primary: true },
        { id: 2, name: 'DELL U2720Q · 3840 × 2160', primary: false }
      ]
    })
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Full screen/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Choose a display' })
    expect(dialog).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /DELL U2720Q/ }))
    expect(window.phcapture.capture.fullScreen).toHaveBeenCalledWith(2)
  })

  it('lists windows to capture and shows a capture error in words', async () => {
    window.phcapture.capture.window.mockResolvedValue({ ok: false, error: { message: 'That window was closed.' } })
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Window/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Notes/ }))
    expect(window.phcapture.capture.window).toHaveBeenCalledWith('window:1')
    expect(await screen.findByRole('alert')).toHaveTextContent('That window was closed.')
  })

  it('shows saved screenshots in Recent', async () => {
    window.phcapture.recent.list.mockResolvedValue({
      ok: true,
      data: [{ path: '/x/Screenshot 1.png', name: 'Screenshot 1.png', width: 800, height: 600, bytes: 20480, createdAt: '2026-12-16T10:00:00Z' }]
    })
    render(<App />)
    expect(await screen.findByText('Screenshot 1.png')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show Screenshot 1.png in folder' }))
    expect(window.phcapture.recent.showInFolder).toHaveBeenCalledWith('/x/Screenshot 1.png')
  })

  it('shows permission states in words and opens system settings for a denied one', async () => {
    render(<App />)
    const denied = await screen.findByRole('button', { name: /Denied/ })
    expect(screen.getByText(/Granted/)).toBeInTheDocument()
    await userEvent.click(denied)
    expect(window.phcapture.permissions.openSettings).toHaveBeenCalledWith('screen')
  })

  it('navigates with the sidebar and marks the current page', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Recordings' }))
    expect(screen.getByRole('heading', { name: 'Recordings' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recordings' })).toHaveAttribute('aria-current', 'page')
  })

  it('switches to the light theme from Settings', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await userEvent.click(await screen.findByRole('radio', { name: 'Light' }))
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ theme: 'light' })
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('light'))
  })

  it('turns on launch at login only when asked', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    const toggle = await screen.findByRole('switch', { name: 'Open PhCapture when I log in' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')
    await userEvent.click(toggle)
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ launchAtLogin: true })
  })

  it('updates when settings change in the main process', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    await screen.findByText('/Users/test/Movies/PhCapture')
    changeListener({ ...baseSettings, resolvedSaveFolder: '/Volumes/Work/Captures', saveFolder: '/Volumes/Work/Captures' })
    expect(await screen.findByText('/Volumes/Work/Captures')).toBeInTheDocument()
  })
})
