import { useEffect, useState } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { acceleratorFromEvent, DEFAULT_SHORTCUTS, findDuplicate, formatAccelerator, isValidAccelerator, SHORTCUT_ACTIONS } from '@shared/shortcuts.js'
import { Button, Card, SettingsRow } from './ui.jsx'

// Registration results from the main process: which shortcuts another app already owns.
function useShortcutStatus() {
  const [status, setStatus] = useState({})
  useEffect(() => {
    let active = true
    const api = window.phcapture.shortcuts
    api.status().then((result) => active && result.ok && setStatus(result.data))
    const off = api.onChange((next) => setStatus(next))
    return () => {
      active = false
      off()
    }
  }, [])
  return [status, setStatus]
}

// Global keyboard shortcuts (REC-12): press a field, then the new keys.
// Conflicts with another PhCapture action are refused; conflicts with other
// apps are shown, because the system will not give PhCapture those keys.
export function ShortcutsCard({ shortcuts, platform, onUpdate }) {
  const [status, setStatus] = useShortcutStatus()
  const [editing, setEditing] = useState(null) // action id
  const [message, setMessage] = useState(null)

  useEffect(() => {
    if (!editing) return undefined
    const api = window.phcapture.shortcuts
    api.setEditing(true)
    const finish = () => api.setEditing(false).then((result) => result.ok && setStatus(result.data))
    const onKey = async (event) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setEditing(null)
        return
      }
      const accelerator = acceleratorFromEvent(event, platform)
      if (!accelerator) return // only modifiers so far
      if (!isValidAccelerator(accelerator)) {
        setMessage(`${formatAccelerator(accelerator, platform)} cannot be used. Add Ctrl, Alt or ${platform === 'darwin' ? '⌘' : 'Win'}.`)
        return
      }
      const next = { ...shortcuts, [editing]: accelerator }
      const clash = findDuplicate(next, platform)
      if (clash) {
        const other = SHORTCUT_ACTIONS.find((a) => a.id === clash.actions.find((id) => id !== editing))
        setMessage(`${formatAccelerator(accelerator, platform)} is already used for “${other?.label ?? 'another action'}”.`)
        return
      }
      setMessage(null)
      setEditing(null)
      await onUpdate({ shortcuts: next })
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      finish()
    }
  }, [editing, shortcuts, platform, onUpdate, setStatus])

  const isDefault = SHORTCUT_ACTIONS.every(({ id }) => shortcuts[id] === DEFAULT_SHORTCUTS[id])

  return (
    <Card
      title="Keyboard shortcuts"
      actions={
        !isDefault && (
          <Button variant="ghost" onClick={() => onUpdate({ shortcuts: { ...DEFAULT_SHORTCUTS } })}>
            <RotateCcw size={14} aria-hidden="true" /> Restore defaults
          </Button>
        )
      }
    >
      <p className="m-0 mb-4 text-[13px] text-secondary">These work even when PhCapture is in the background.</p>
      {SHORTCUT_ACTIONS.map(({ id, label }) => {
        const value = shortcuts[id]
        const taken = value && status[id] && status[id].accelerator === value && !status[id].registered
        return (
          <SettingsRow key={id} title={label} description={taken ? 'Another app is using this shortcut. Choose a different one.' : undefined}>
            <button
              type="button"
              aria-label={`Shortcut for ${label}: ${editing === id ? 'Press keys…' : formatAccelerator(value, platform)}`}
              aria-pressed={editing === id}
              onClick={() => {
                setMessage(null)
                setEditing(editing === id ? null : id)
              }}
              className={`h-9 min-w-[150px] rounded-lg border px-3 font-mono text-[13px] ${
                editing === id ? 'border-accent bg-accent/10 text-primary' : taken ? 'border-warning text-warning' : 'border-subtle bg-elevated text-primary'
              }`}
            >
              {editing === id ? 'Press keys…' : formatAccelerator(value, platform)}
            </button>
            <Button
              variant="ghost"
              aria-label={`Turn off the shortcut for ${label}`}
              title="Turn off"
              disabled={!value}
              onClick={() => onUpdate({ shortcuts: { ...shortcuts, [id]: '' } })}
            >
              <X size={14} aria-hidden="true" />
            </Button>
          </SettingsRow>
        )
      })}
      {message && (
        <p role="alert" className="m-0 mt-3 text-[13px] text-warning">
          ! {message}
        </p>
      )}
      {editing && !message && <p className="m-0 mt-3 text-[13px] text-secondary">Press the new keys, or Esc to cancel.</p>}
    </Card>
  )
}
