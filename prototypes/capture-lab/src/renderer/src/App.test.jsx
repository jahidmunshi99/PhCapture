import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import App from './App.jsx'

const environment = {
  platform: 'darwin',
  arch: 'arm64',
  osRelease: '25.0.0',
  systemVersion: '26.1',
  versions: { app: '0.0.1', electron: '45.7.0', chrome: '1', node: '22' },
  packaged: false,
  permissions: { screen: 'denied', microphone: 'granted', camera: 'not-determined' }
}

beforeEach(() => {
  window.lab = {
    getEnvironment: vi.fn().mockResolvedValue({ ok: true, data: environment }),
    listSources: vi.fn().mockResolvedValue({ ok: true, data: [] }),
    selectSource: vi.fn(),
    saveFile: vi.fn(),
    openFolder: vi.fn(),
    openPrivacySettings: vi.fn()
  }
})

describe('Capture Lab shell', () => {
  it('shows system details and permission states in words', async () => {
    render(<App />)
    expect(await screen.findByText('macOS 26.1 (arm64)')).toBeInTheDocument()
    expect(screen.getByText('✕ Denied')).toBeInTheDocument()
    expect(screen.getByText('! Not asked yet')).toBeInTheDocument()
  })

  it('navigates to the screen test and explains an empty source list', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Screen capture' }))
    expect(await screen.findByRole('heading', { name: 'Screen capture' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText(/No sources found/)).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /Start preview/ })).toBeDisabled()
  })

  it('lists every test as not run on the report page', async () => {
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: 'Report' }))
    expect(await screen.findByRole('heading', { name: 'Report' })).toBeInTheDocument()
    expect(screen.getAllByText('Not run').length).toBeGreaterThanOrEqual(4)
  })
})
