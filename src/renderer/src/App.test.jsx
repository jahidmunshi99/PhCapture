import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App.jsx'

const baseSettings = {
  version: 1,
  theme: 'dark',
  screenshotFormat: 'png',
  saveFolder: null,
  launchAtLogin: false,
  recordingPreset: 'balanced',
  recordMicrophone: false,
  microphoneId: 'default',
  recordSystemAudio: false,
  recordAnnotations: true,
  webcamEnabled: false,
  cameraId: 'default',
  webcamShape: 'circle',
  webcamAnchor: 'bottom-right',
  webcamX: 0.85,
  webcamY: 0.8,
  webcamSize: 0.24,
  webcamBorder: true,
  webcamBorderColor: '#FFFFFF',
  webcamMirror: true,
  webcamBackground: 'none',
  customBackground: null,
  shortcuts: { recordToggle: 'Alt+Shift+R', pauseResume: 'Alt+Shift+P', screenshotRegion: 'Alt+Shift+S', screenshotFullScreen: 'Alt+Shift+F', pickColor: 'Alt+Shift+C' },
  checkForUpdates: true,
  showToolbar: true,
  resolvedSaveFolder: '/Users/test/Movies/PhCapture'
}

let settings
let changeListener
let recordingListener
let shortcutListener
let updateListener
let screenHelpListener
let navigateListener

beforeEach(() => {
  settings = { ...baseSettings }
  document.documentElement.dataset.theme = 'dark'
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
  window.phcapture = {
    app: {
      getInfo: vi.fn().mockResolvedValue({ ok: true, data: { version: '0.1.0', platform: 'darwin', arch: 'arm64', electron: '45.7.0' } }),
      onNavigate: vi.fn((listener) => {
        navigateListener = listener
        return () => {}
      }),
      showWindow: vi.fn().mockResolvedValue({ ok: true, data: {} })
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
    camera: {
      chooseBackground: vi.fn().mockResolvedValue({ ok: true, data: { canceled: true } }),
      getBackground: vi.fn().mockResolvedValue({ ok: true, data: null })
    },
    shortcuts: {
      status: vi.fn().mockResolvedValue({
        ok: true,
        data: {
          recordToggle: { accelerator: 'Alt+Shift+R', registered: true },
          pauseResume: { accelerator: 'Alt+Shift+P', registered: true },
          screenshotRegion: { accelerator: 'Alt+Shift+S', registered: false },
          screenshotFullScreen: { accelerator: 'Alt+Shift+F', registered: true }
        }
      }),
      ready: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      setEditing: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      onChange: vi.fn(() => () => {}),
      onTriggered: vi.fn((listener) => {
        shortcutListener = listener
        return () => {}
      })
    },
    toolbar: {
      isOpen: vi.fn().mockResolvedValue({ ok: true, data: false }),
      setOpen: vi.fn(async (open) => ({ ok: true, data: open })),
      onChange: vi.fn(() => () => {})
    },
    updates: {
      getState: vi.fn().mockResolvedValue({
        ok: true,
        data: { status: 'idle', currentVersion: '0.5.0-beta.1', version: null, notes: '', percent: 0, error: null, inApp: false, releaseUrl: null, lastChecked: null }
      }),
      check: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      download: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      install: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      onState: vi.fn((listener) => {
        updateListener = listener
        return () => {}
      })
    },
    diagnostics: {
      create: vi.fn().mockResolvedValue({ ok: true, data: { text: 'PhCapture diagnostic report\n[App]\nversion: 0.5.0-beta.1' } }),
      copy: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      save: vi.fn().mockResolvedValue({ ok: true, data: { canceled: false } })
    },
    files: { openSaveFolder: vi.fn().mockResolvedValue({ ok: true, data: {} }) },
    permissions: {
      get: vi.fn().mockResolvedValue({ ok: true, data: { screen: 'denied', microphone: 'granted', camera: 'not-determined' } }),
      openSettings: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      resetScreen: vi.fn().mockResolvedValue({ ok: true, data: { reset: true } }),
      relaunch: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      onScreenHelp: vi.fn((listener) => {
        screenHelpListener = listener
        return () => {}
      })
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
    },
    recording: {
      support: vi.fn().mockResolvedValue({
        ok: true,
        data: {
          platform: 'linux',
          systemAudio: { available: false, note: 'System audio is not supported on this system yet.' },
          mp4: { available: true, encoder: 'libx264' },
          gif: true,
          presets: [
            { id: 'balanced', label: 'Balanced', detail: 'Up to 1080p, 30 FPS' },
            { id: 'high', label: 'High quality', detail: 'Source resolution, up to 60 FPS' },
            { id: 'small', label: 'Smaller file', detail: 'Up to 720p, 30 FPS' }
          ]
        }
      }),
      askMicrophone: vi.fn().mockResolvedValue({ ok: true, data: { granted: true } }),
      askCamera: vi.fn().mockResolvedValue({ ok: true, data: { granted: false } }),
      start: vi.fn().mockResolvedValue({ ok: true, data: { canceled: false, sessionId: 's1' } }),
      command: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      getState: vi.fn().mockResolvedValue({ ok: true, data: { state: 'idle' } }),
      onState: vi.fn((listener) => {
        recordingListener = listener
        return () => {}
      }),
      library: vi.fn().mockResolvedValue({ ok: true, data: [] }),
      openFile: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      showFile: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      recoverList: vi.fn().mockResolvedValue({ ok: true, data: [] }),
      recover: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      discardRecovered: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      rename: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      trash: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      forget: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      exportFile: vi.fn().mockResolvedValue({ ok: true, data: { name: 'A (720p).mp4' } }),
      onExportProgress: vi.fn(() => () => {})
    }
  }
})

describe('App shell', () => {
  it('opens on Home with screenshot and recording tools available', async () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Full screen/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Record' })).toBeEnabled()
    expect(await screen.findByText('System audio: unavailable')).toBeInTheDocument()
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
    await screen.findByRole('button', { name: /Denied/ })
    expect(screen.getByText(/Granted/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Not asked/ }))
    expect(window.phcapture.permissions.openSettings).toHaveBeenCalledWith('camera')
  })

  it('explains macOS screen access in its own window instead of only opening System Settings', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: /Denied/ }))
    const dialog = screen.getByRole('dialog', { name: 'Allow screen recording' })
    expect(window.phcapture.permissions.openSettings).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Fix permission' }))
    expect(window.phcapture.permissions.resetScreen).toHaveBeenCalled()
    expect(await within(dialog).findByRole('status')).toHaveTextContent('Switch PhCapture on')

    await userEvent.click(within(dialog).getByRole('button', { name: 'Open System Settings' }))
    expect(window.phcapture.permissions.openSettings).toHaveBeenCalledWith('screen')
    await userEvent.click(within(dialog).getByRole('button', { name: /Quit & Reopen/ }))
    expect(window.phcapture.permissions.relaunch).toHaveBeenCalled()

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('dialog', { name: 'Allow screen recording' })).not.toBeInTheDocument()
  })

  it('opens the screen access help when the main process reports missing access', async () => {
    render(<App />)
    await screen.findByRole('button', { name: /Denied/ })
    act(() => screenHelpListener())
    expect(screen.getByRole('dialog', { name: 'Allow screen recording' })).toBeInTheDocument()
  })

  it('navigates with the sidebar and marks the current page', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Recordings' }))
    expect(screen.getByRole('heading', { name: 'Recordings' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recordings' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows the app version and its creator at the bottom of the sidebar', async () => {
    render(<App />)
    const about = await screen.findByRole('contentinfo', { name: 'About PhCapture' })
    await waitFor(() => expect(about).toHaveTextContent('Version 0.1.0'))
    expect(about).toHaveTextContent('by Progive')
  })

  it('turns the on-screen camera preview off from Settings', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    const toggle = await screen.findByRole('switch', { name: 'Show my camera while recording' })
    expect(toggle).toBeChecked()
    await userEvent.click(toggle)
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ webcamPreview: false })
  })

  it('chooses how a recording starts from Settings', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Settings' }))
    expect(await screen.findByRole('radio', { name: 'When I click' })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: 'After 5 s' }))
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ recordStartDelay: 5 })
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

  it('records the only display from Home with the saved choices', async () => {
    settings = { ...baseSettings, recordMicrophone: true, microphoneId: 'mic-2', recordingPreset: 'small' }
    render(<App />)
    await screen.findByText('Microphone: on')
    await userEvent.click(screen.getByRole('button', { name: 'Record' }))
    expect(window.phcapture.recording.start).toHaveBeenCalledWith({
      source: { kind: 'display', id: '1' },
      preset: 'small',
      startDelay: 0,
      microphone: { deviceId: 'mic-2' },
      systemAudio: false,
      webcam: null,
      annotations: true
    })
  })

  it('sets up a window recording on the Capture page and explains missing system audio', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Set up…' }))
    expect(await screen.findByText('System audio is not supported on this system yet.')).toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Record system audio' })).toBeDisabled()
    await userEvent.click(screen.getByLabelText('High quality'))
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ recordingPreset: 'high' })
    await userEvent.click(screen.getByLabelText('Window'))
    await userEvent.click(screen.getByRole('button', { name: 'Choose window…' }))
    await userEvent.click(await screen.findByRole('button', { name: /Notes/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Record' }))
    expect(window.phcapture.recording.start).toHaveBeenCalledWith({
      source: { kind: 'window', id: 'window:1' },
      preset: 'high',
      startDelay: 0,
      microphone: null,
      systemAudio: false,
      webcam: null,
      annotations: true
    })
  })

  it('shows saving progress and then the finished recording', async () => {
    render(<App />)
    await waitFor(() => expect(recordingListener).toBeTypeOf('function'))
    recordingListener({ state: 'finalizing', progress: 0.4 })
    expect(await screen.findByRole('progressbar', { name: 'Saving progress' })).toHaveAttribute('aria-valuenow', '40')
    recordingListener({
      state: 'done',
      result: { path: '/v/Recording.mp4', name: 'Recording.mp4', format: 'mp4', durationMs: 65000, width: 1920, height: 1080, bytes: 5 * 1024 * 1024, warnings: ['The microphone was disconnected.'] }
    })
    expect(await screen.findByRole('dialog', { name: 'Recording saved' })).toBeInTheDocument()
    expect(screen.getByText('1:05')).toBeInTheDocument()
    expect(screen.getByText('1920 × 1080')).toBeInTheDocument()
    expect(screen.getByText('5.0 MB')).toBeInTheDocument()
    expect(screen.getByText('! The microphone was disconnected.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(window.phcapture.recording.openFile).toHaveBeenCalledWith('/v/Recording.mp4')
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(window.phcapture.recording.command).toHaveBeenCalledWith('dismiss')
  })

  it('lists recordings and offers to recover an interrupted one', async () => {
    window.phcapture.recording.library.mockResolvedValue({
      ok: true,
      data: [{ path: '/v/A.mp4', name: 'A.mp4', format: 'mp4', durationMs: 3000, width: 1280, height: 720, bytes: 2048, createdAt: '2026-12-16T10:00:00Z' }]
    })
    window.phcapture.recording.recoverList.mockResolvedValue({
      ok: true,
      data: [{ id: '11111111-1111-1111-1111-111111111111', startedAt: '2026-12-16T09:00:00Z', source: { label: 'Region' }, bytes: 4096 }]
    })
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Recordings/ }))
    expect(await screen.findByText('A.mp4')).toBeInTheDocument()
    expect(screen.getByText('0:03')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Recover' }))
    expect(window.phcapture.recording.recover).toHaveBeenCalledWith('11111111-1111-1111-1111-111111111111')
  })

  it('searches, renames, exports and bins recordings', async () => {
    window.phcapture.recording.library.mockResolvedValue({
      ok: true,
      data: [
        { path: '/v/Team demo.mp4', name: 'Team demo.mp4', format: 'mp4', kind: 'recording', durationMs: 90_000, width: 1920, height: 1080, hasAudio: true, bytes: 9e6, createdAt: '2026-12-16T10:00:00Z' },
        { path: '/v/Bug.mp4', name: 'Bug.mp4', format: 'mp4', kind: 'recording', durationMs: 20_000, width: 1280, height: 720, hasAudio: false, bytes: 2e6, createdAt: '2026-12-16T11:00:00Z' },
        { path: '/v/Gone.mp4', name: 'Gone.mp4', format: 'mp4', kind: 'recording', durationMs: 1000, bytes: 1, createdAt: '2026-12-16T12:00:00Z', missing: true }
      ]
    })
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Recordings/ }))
    expect(await screen.findByText('Team demo.mp4')).toBeInTheDocument()
    expect(screen.getByText('Missing')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove from list' }))
    expect(window.phcapture.recording.forget).toHaveBeenCalledWith('/v/Gone.mp4')

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search recordings' }), 'team')
    expect(screen.queryByText('Bug.mp4')).not.toBeInTheDocument()
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Search recordings' }))

    await userEvent.click(screen.getByRole('button', { name: 'Rename Team demo.mp4' }))
    const field = screen.getByRole('textbox', { name: 'New name' })
    expect(field).toHaveValue('Team demo')
    await userEvent.clear(field)
    await userEvent.type(field, 'Sprint review{Enter}')
    expect(window.phcapture.recording.rename).toHaveBeenCalledWith('/v/Team demo.mp4', 'Sprint review')

    // A 90-second clip is too long for a GIF; a silent one has no audio to export.
    await userEvent.click(screen.getByRole('button', { name: 'Export Team demo.mp4' }))
    const dialog = screen.getByRole('dialog', { name: 'Export Team demo.mp4' })
    expect(within(dialog).getByRole('button', { name: /Animated GIF/ })).toBeDisabled()
    expect(within(dialog).getByText(/limited to 60 seconds/)).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: /MP4 · 720p/ }))
    expect(window.phcapture.recording.exportFile).toHaveBeenCalledWith('/v/Team demo.mp4', 'mp4-720')
    expect(await screen.findByText('✓ Exported “A (720p).mp4”.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Export Bug.mp4' }))
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: /Audio only/ })).toBeDisabled()
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' }))

    await userEvent.click(screen.getByRole('button', { name: 'Move Bug.mp4 to the bin' }))
    expect(window.phcapture.recording.trash).toHaveBeenCalledWith('/v/Bug.mp4')
  })

  it('records with the webcam layout and explains a blocked camera', async () => {
    settings = { ...baseSettings, webcamEnabled: true, webcamShape: 'rounded' }
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Set up…' }))
    expect(await screen.findByText(/Camera access is off/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Top left' }))
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ webcamAnchor: 'top-left' })
    await userEvent.click(screen.getByRole('button', { name: 'Ocean' }))
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ webcamBackground: 'ocean' })
    await userEvent.click(screen.getByRole('button', { name: 'Record' }))
    await waitFor(() => expect(window.phcapture.recording.start).toHaveBeenCalled())
    const request = window.phcapture.recording.start.mock.calls[0][0]
    expect(request.webcam).toEqual({
      deviceId: 'default',
      layout: { shape: 'rounded', anchor: 'top-left', x: 0.85, y: 0.8, size: 0.24, border: true, borderColor: '#FFFFFF', mirror: true },
      background: 'ocean',
      preview: true
    })
  })

  it('offers built-in camera backgrounds and asks for a picture of your own', async () => {
    settings = { ...baseSettings, webcamEnabled: true }
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Set up…' }))
    const group = await screen.findByRole('group', { name: 'Camera background' })
    for (const name of ['None', 'Blur', 'Strong blur', 'Midnight', 'Ocean', 'Sunset', 'Forest', 'Aurora', 'City lights', 'Studio', 'Soft light']) {
      expect(within(group).getByRole('button', { name })).toBeInTheDocument()
    }
    expect(within(group).getByRole('button', { name: 'None' })).toHaveAttribute('aria-pressed', 'true')
    window.phcapture.camera.chooseBackground.mockResolvedValue({ ok: false, error: { message: 'Only PNG, JPEG and WebP pictures can be used.' } })
    await userEvent.click(within(group).getByRole('button', { name: 'Add picture' }))
    expect(window.phcapture.camera.chooseBackground).toHaveBeenCalled()
    expect(await screen.findByText(/Only PNG, JPEG and WebP/)).toBeInTheDocument()
  })

  it('shows shortcuts, flags one another app owns and records a new one', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Settings/ }))
    const field = await screen.findByRole('button', { name: /^Shortcut for Start or stop recording/ })
    expect(field).toHaveTextContent('⌥⇧R')
    expect(await screen.findByText('Another app is using this shortcut. Choose a different one.')).toBeInTheDocument()
    await userEvent.click(field)
    expect(window.phcapture.shortcuts.setEditing).toHaveBeenCalledWith(true)
    // Shift plus a letter alone would take over typing, so it is refused.
    await userEvent.keyboard('{Shift>}K{/Shift}')
    expect(await screen.findByText(/cannot be used/)).toBeInTheDocument()
    // The same keys as another action are refused too.
    await userEvent.keyboard('{Alt>}{Shift>}S{/Shift}{/Alt}')
    expect(await screen.findByText(/already used for “Screenshot of a region”/)).toBeInTheDocument()
    await userEvent.keyboard('{Control>}{Alt>}R{/Alt}{/Control}')
    await waitFor(() =>
      expect(window.phcapture.settings.update).toHaveBeenCalledWith({
        shortcuts: { recordToggle: 'Control+Alt+R', pauseResume: 'Alt+Shift+P', screenshotRegion: 'Alt+Shift+S', screenshotFullScreen: 'Alt+Shift+F', pickColor: 'Alt+Shift+C' }
      })
    )
    expect(window.phcapture.shortcuts.setEditing).toHaveBeenCalledWith(false)
  })

  it('runs a region screenshot from the global shortcut', async () => {
    render(<App />)
    await screen.findByRole('heading', { name: 'Home' })
    await waitFor(() => expect(shortcutListener).toBeTypeOf('function'))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Record' })).toBeEnabled())
    await shortcutListener({ action: 'screenshotRegion', displayId: '1' })
    await waitFor(() => expect(window.phcapture.capture.region).toHaveBeenCalled())
  })

  it('takes one screenshot after another from the capture bar', async () => {
    render(<App />)
    // Actions sent before the page is ready wait in the main process.
    await waitFor(() => expect(window.phcapture.shortcuts.ready).toHaveBeenCalled())
    await act(() => shortcutListener({ action: 'screenshotFullScreen', displayId: '1' }))
    expect(await screen.findByRole('toolbar', { name: 'Editing tools' })).toBeInTheDocument()
    // Nothing was drawn, so the next capture replaces this one.
    await act(() => shortcutListener({ action: 'screenshotRegion', displayId: '1' }))
    expect(window.phcapture.capture.region).toHaveBeenCalled()
    await act(() => shortcutListener({ action: 'screenshotWindow', displayId: '1' }))
    expect(await screen.findByRole('button', { name: /Notes/ })).toBeInTheDocument()
  })

  it('goes to Home from an open screenshot when the bar asks for it', async () => {
    render(<App />)
    await waitFor(() => expect(window.phcapture.shortcuts.ready).toHaveBeenCalled())
    await act(() => shortcutListener({ action: 'screenshotFullScreen', displayId: '1' }))
    expect(await screen.findByRole('toolbar', { name: 'Editing tools' })).toBeInTheDocument()
    act(() => navigateListener('home'))
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeInTheDocument()
  })

  it('shows the capture bar from Home and turns starting with it on and off in Settings', async () => {
    render(<App />)
    await userEvent.click(await screen.findByRole('button', { name: 'Show capture bar' }))
    expect(window.phcapture.toolbar.setOpen).toHaveBeenCalledWith(true)
    // Only for now: what happens at the next start does not change.
    expect(window.phcapture.settings.update).not.toHaveBeenCalled()
    expect(await screen.findByRole('button', { name: 'Hide capture bar' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Settings/ }))
    const toggle = await screen.findByRole('switch', { name: 'Start with only the capture bar' })
    expect(toggle).toBeChecked()
    await userEvent.click(toggle)
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ showToolbar: false })
  })

  it('shows the diagnostic report before copying or saving it', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Settings/ }))
    await userEvent.click(await screen.findByRole('button', { name: /Create report/ }))
    expect(window.phcapture.diagnostics.create).toHaveBeenCalledWith({ webgl: expect.stringMatching(/yes|no/) })
    expect(await screen.findByLabelText('Diagnostic report')).toHaveTextContent('version: 0.5.0-beta.1')
    expect(window.phcapture.diagnostics.copy).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: /Copy/ }))
    expect(await screen.findByText('Copied to the clipboard.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Save as/ }))
    expect(window.phcapture.diagnostics.save).toHaveBeenCalled()
  })

  it('checks for updates and offers the new version', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: /Settings/ }))
    expect(await screen.findByRole('switch', { name: 'Check for updates automatically' })).toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: /Check now/ }))
    expect(window.phcapture.updates.check).toHaveBeenCalled()
    act(() =>
      updateListener({
        status: 'available',
        currentVersion: '0.5.0-beta.1',
        version: '0.5.0-beta.2',
        notes: '• Faster export',
        percent: 0,
        error: null,
        inApp: true,
        releaseUrl: 'https://github.com/jahidmunshi99/PhCapture/releases/tag/v0.5.0-beta.2',
        lastChecked: '2026-12-17T05:00:00Z'
      })
    )
    const card = within(document.getElementById('updates'))
    expect(card.getByText('PhCapture 0.5.0-beta.2 is available. You have 0.5.0-beta.1.')).toBeInTheDocument()
    await userEvent.click(card.getByRole('button', { name: /Download update/ }))
    expect(window.phcapture.updates.download).toHaveBeenCalled()
    act(() => updateListener({ status: 'ready', currentVersion: '0.5.0-beta.1', version: '0.5.0-beta.2', notes: '', percent: 100, error: null, inApp: true }))
    await userEvent.click(card.getByRole('button', { name: /Restart and update/ }))
    expect(window.phcapture.updates.install).toHaveBeenCalled()
    await userEvent.click(screen.getByRole('switch', { name: 'Check for updates automatically' }))
    expect(window.phcapture.settings.update).toHaveBeenCalledWith({ checkForUpdates: false })
  })

  it('shows a new version in the sidebar and at the top of Settings', async () => {
    render(<App />)
    await screen.findByRole('button', { name: 'Settings' })
    act(() =>
      updateListener({
        status: 'available',
        currentVersion: '0.5.0-beta.2',
        version: '0.5.0-beta.3',
        notes: '• New logo',
        percent: 0,
        error: null,
        inApp: false,
        releaseUrl: 'https://github.com/jahidmunshi99/PhCapture/releases/tag/v0.5.0-beta.3',
        lastChecked: '2026-12-21T05:00:00Z'
      })
    )
    await userEvent.click(screen.getByRole('button', { name: 'Settings, update available' }))
    const notice = within(screen.getByRole('region', { name: 'Update available' }))
    expect(notice.getByText('PhCapture 0.5.0-beta.3 is available. You have 0.5.0-beta.2.')).toBeInTheDocument()
    await userEvent.click(notice.getByRole('button', { name: /Open download page/ }))
    expect(window.phcapture.updates.download).toHaveBeenCalled()
    await userEvent.click(notice.getByRole('button', { name: 'What’s new' }))
    expect(screen.getByText('• New logo')).toBeVisible()
    act(() => updateListener({ status: 'up-to-date', currentVersion: '0.5.0-beta.3', version: null, notes: '', percent: 0, error: null, inApp: false }))
    expect(screen.queryByRole('region', { name: 'Update available' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument()
  })

  it('turns drawing off for window recordings', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('button', { name: 'Set up…' }))
    expect(await screen.findByRole('switch', { name: 'Allow drawing while recording' })).toBeEnabled()
    await userEvent.click(screen.getByLabelText('Window'))
    expect(screen.getByRole('switch', { name: 'Allow drawing while recording' })).toBeDisabled()
    expect(screen.getByText('Drawing is available for full-screen and region recordings.')).toBeInTheDocument()
  })
})
