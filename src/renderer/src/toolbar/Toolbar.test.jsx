import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toolbar } from './Toolbar.jsx'

beforeEach(() => {
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })
})

describe('Capture bar', () => {
  it('starts each action and shows the current shortcuts', async () => {
    let push
    const api = {
      getState: vi.fn().mockResolvedValue({ ok: true, data: { platform: 'win32', theme: 'light', shortcuts: { screenshotRegion: 'Alt+Shift+S', pickColor: '' } } }),
      run: vi.fn().mockResolvedValue({ ok: true, data: {} }),
      onSettings: vi.fn((listener) => {
        push = listener
        return () => {}
      })
    }
    render(<Toolbar api={api} />)
    expect(await screen.findByTitle('Screenshot of a region (Alt+Shift+S)')).toBeInTheDocument()
    expect(screen.getByTitle('Pick a color and copy its code')).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('light')
    act(() => push({ theme: 'dark', shortcuts: { pickColor: 'Alt+Shift+C' } }))
    expect(screen.getByTitle('Pick a color and copy its code (Alt+Shift+C)')).toBeInTheDocument()

    expect(document.documentElement.dataset.theme).toBe('dark')

    for (const button of screen.getAllByRole('button')) await userEvent.click(button)
    expect(api.run.mock.calls.map(([action]) => action)).toEqual([
      'screenshotFullScreen',
      'screenshotWindow',
      'screenshotRegion',
      'recordToggle',
      'pickColor',
      'open',
      'close'
    ])
    // Settings sits just left of the close button.
    expect(screen.getAllByRole('button').slice(-2).map((b) => b.getAttribute('aria-label'))).toEqual(['Settings and home', 'Close'])
  })
})
