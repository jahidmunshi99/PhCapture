import { useEffect, useState } from 'react'
import { AppWindow, Crop, GripVertical, Maximize2, Monitor, Pipette, Video, X } from 'lucide-react'
import { formatAccelerator } from '@shared/shortcuts.js'
import { useThemeEffect } from '../lib/hooks.js'

const ACTIONS = [
  { id: 'screenshotFullScreen', label: 'Screenshot of the full screen', icon: Monitor },
  { id: 'screenshotWindow', label: 'Screenshot of a window', icon: AppWindow },
  { id: 'screenshotRegion', label: 'Screenshot of a region', icon: Crop },
  { id: 'recordToggle', label: 'Record the screen', icon: Video, tone: 'text-danger' },
  { id: 'pickColor', label: 'Pick a color and copy its code', icon: Pipette }
]

function BarButton({ label, hint, onClick, children }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={hint ? `${label} (${hint})` : label}
      onClick={onClick}
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-primary transition-colors duration-150 hover:bg-surface"
      style={{ WebkitAppRegion: 'no-drag' }}
    >
      {children}
    </button>
  )
}

const Divider = () => <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-subtle" />

// The always-on-top capture bar. Drag it by its handle or any empty part.
export function Toolbar({ api }) {
  const [state, setState] = useState({ platform: undefined, theme: null, shortcuts: {} })
  useThemeEffect(state.theme)

  useEffect(() => {
    let active = true
    api.getState().then((result) => active && result.ok && setState(result.data))
    const off = api.onSettings((next) => setState((current) => ({ ...current, ...next })))
    return () => {
      active = false
      off()
    }
  }, [api])

  const hint = (id) => (state.shortcuts[id] ? formatAccelerator(state.shortcuts[id], state.platform) : null)

  return (
    <div
      role="toolbar"
      aria-label="PhCapture capture bar"
      className="flex h-full items-center gap-0.5 border border-subtle bg-elevated px-1.5"
      style={{ WebkitAppRegion: 'drag' }}
    >
      <GripVertical size={16} aria-hidden="true" className="mr-0.5 shrink-0 text-muted" />
      {ACTIONS.map(({ id, label, icon: Icon, tone }) => (
        <BarButton key={id} label={label} hint={hint(id)} onClick={() => api.run(id)}>
          <Icon size={18} aria-hidden="true" className={tone} />
        </BarButton>
      ))}
      <Divider />
      <BarButton label="Open PhCapture" onClick={() => api.run('open')}>
        <Maximize2 size={16} aria-hidden="true" />
      </BarButton>
      <BarButton label="Hide this bar (turn it on again in Settings)" onClick={() => api.run('hide')}>
        <X size={16} aria-hidden="true" />
      </BarButton>
    </div>
  )
}
