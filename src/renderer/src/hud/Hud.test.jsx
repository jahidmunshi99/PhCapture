import { describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Hud } from './Hud.jsx'

function setup(initial = { state: 'preparing' }) {
  let push
  let pushLevels
  const api = {
    command: vi.fn().mockResolvedValue({ ok: true }),
    getState: vi.fn().mockResolvedValue({ ok: true, data: initial }),
    onLevels: vi.fn((listener) => {
      pushLevels = listener
      return () => {}
    }),
    onState: vi.fn((listener) => {
      push = listener
      return () => {}
    })
  }
  render(<Hud api={api} />)
  return { api, push: (state) => act(() => push(state)), levels: (l) => act(() => pushLevels(l)) }
}

describe('Recording HUD', () => {
  it('waits for a click on Start, even when it opened after the state was sent', async () => {
    const { api } = setup({ state: 'ready' })
    await userEvent.click(await screen.findByRole('button', { name: 'Start recording' }))
    expect(api.command).toHaveBeenCalledWith('start')
    expect(screen.queryByRole('button', { name: 'Stop and save' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.command).toHaveBeenCalledWith('cancel')
  })

  it('counts down and lets the user cancel before recording starts', async () => {
    const { api, push } = setup()
    push({ state: 'countdown', countdown: 3 })
    expect(screen.getByRole('timer')).toHaveTextContent('Starting in 3')
    await userEvent.click(screen.getByRole('button', { name: 'Start now' }))
    expect(api.command).toHaveBeenCalledWith('start')
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(api.command).toHaveBeenCalledWith('cancel')
  })

  it('shows elapsed time without paused stretches and sends pause, mute and stop', async () => {
    const { api, push } = setup()
    push({ state: 'recording', activeMs: 61000, runningSince: null, hasMicrophone: true, micMuted: false })
    expect(screen.getByRole('timer')).toHaveTextContent('1:01')
    await userEvent.click(screen.getByRole('button', { name: 'Pause' }))
    expect(api.command).toHaveBeenCalledWith('pause')
    await userEvent.click(screen.getByRole('button', { name: 'Mute microphone' }))
    expect(api.command).toHaveBeenCalledWith('mute')
    push({ state: 'paused', activeMs: 62000, runningSince: null, hasMicrophone: true, micMuted: true })
    expect(screen.getByText('Paused')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unmute microphone' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }))
    expect(api.command).toHaveBeenCalledWith('resume')
    await userEvent.click(screen.getByRole('button', { name: 'Stop and save' }))
    expect(api.command).toHaveBeenCalledWith('stop')
  })

  it('shows audio levels and toggles drawing and the webcam', async () => {
    const { api, push, levels } = setup()
    push({ state: 'recording', activeMs: 0, runningSince: null, hasMicrophone: true, hasSystemAudio: true, micMuted: false, hasWebcam: true, webcamVisible: true, canAnnotate: true, annotating: false })
    levels({ microphone: 0.25, system: 1 })
    expect(screen.getByRole('meter', { name: 'Microphone level' })).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByRole('meter', { name: 'System audio level' })).toHaveAttribute('aria-valuenow', '100')
    await userEvent.click(screen.getByRole('button', { name: 'Draw on screen' }))
    expect(api.command).toHaveBeenCalledWith('annotate')
    await userEvent.click(screen.getByRole('button', { name: 'Hide webcam' }))
    expect(api.command).toHaveBeenCalledWith('webcam-off')
    push({ state: 'recording', activeMs: 0, runningSince: null, hasMicrophone: true, micMuted: true, hasWebcam: true, webcamVisible: false, canAnnotate: true, annotating: true })
    expect(screen.getByRole('button', { name: 'Stop drawing' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Show webcam' })).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Microphone level' })).toHaveAttribute('aria-valuenow', '0')
  })
})
