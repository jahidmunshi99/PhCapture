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
    }
  }
})

describe('App shell', () => {
  it('opens on Home with the Design A quick actions, honestly disabled', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Full screen/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Record' })).toBeDisabled()
    expect(screen.getByText('No captures yet')).toBeInTheDocument()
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
