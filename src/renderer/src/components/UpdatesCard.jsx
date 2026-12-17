import { useEffect, useState } from 'react'
import { Download, ExternalLink, RefreshCw, RotateCw } from 'lucide-react'
import { Badge, Button, Card, SettingsRow, Toggle } from './ui.jsx'

export function useUpdates() {
  const [state, setState] = useState(null)
  useEffect(() => {
    let active = true
    const api = window.phcapture.updates
    api.getState().then((result) => active && result.ok && setState(result.data))
    const off = api.onState((next) => setState(next))
    return () => {
      active = false
      off()
    }
  }, [])
  return state
}

function lastCheckedText(iso) {
  if (!iso) return 'Not checked yet.'
  return `Last checked ${new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`
}

// Settings › Updates: automatic checks on or off, check now, then download and
// install (Windows) or open the download page (macOS until builds are signed).
export function UpdatesCard({ settings, onUpdate, updates }) {
  const [error, setError] = useState(null)
  const api = window.phcapture.updates
  const s = updates
  if (!s) return null

  const run = async (task) => {
    const result = await task()
    setError(result.ok ? null : result.error.message)
  }

  let status
  let action = null
  switch (s.status) {
    case 'unsupported':
      status = 'Updates are checked in installed copies of PhCapture. This is a development build.'
      break
    case 'checking':
      status = 'Checking for updates…'
      break
    case 'up-to-date':
      status = `PhCapture ${s.currentVersion} is the latest version. ${lastCheckedText(s.lastChecked)}`
      break
    case 'available':
      status = `PhCapture ${s.version} is available. You have ${s.currentVersion}.`
      action = s.inApp ? (
        <Button variant="primary" onClick={() => run(api.download)}>
          <Download size={14} aria-hidden="true" /> Download update
        </Button>
      ) : (
        <Button variant="primary" onClick={() => run(api.download)}>
          <ExternalLink size={14} aria-hidden="true" /> Open download page
        </Button>
      )
      break
    case 'downloading':
      status = `Downloading PhCapture ${s.version}… ${s.percent}%`
      break
    case 'ready':
      status = `PhCapture ${s.version} is ready. PhCapture will close, install it and open again.`
      action = (
        <Button variant="primary" onClick={() => run(api.install)}>
          <RotateCw size={14} aria-hidden="true" /> Restart and update
        </Button>
      )
      break
    case 'error':
      status = s.error
      break
    default:
      status = lastCheckedText(s.lastChecked)
  }

  const canCheck = !['unsupported', 'checking', 'downloading'].includes(s.status)

  return (
    <Card title="Updates" actions={s.status === 'available' || s.status === 'ready' ? <Badge tone="accent">New version</Badge> : null}>
      <SettingsRow title="Check for updates automatically" description="Once a day at launch. PhCapture asks GitHub for the latest release; nothing else is sent.">
        <Toggle
          label="Check for updates automatically"
          checked={settings.checkForUpdates}
          onChange={(checkForUpdates) => onUpdate({ checkForUpdates })}
        />
      </SettingsRow>
      <div className="flex flex-col gap-3 pt-4">
        <div className="flex items-center gap-3">
          <p role="status" className={`m-0 flex-1 text-[13px] ${s.status === 'error' ? 'text-warning' : 'text-secondary'}`}>
            {status}
          </p>
          {action}
          <Button disabled={!canCheck} onClick={() => run(api.check)}>
            <RefreshCw size={14} aria-hidden="true" className={s.status === 'checking' ? 'animate-spin' : ''} /> Check now
          </Button>
        </div>
        {s.status === 'downloading' && (
          <div className="h-1.5 overflow-hidden rounded-full bg-elevated" role="progressbar" aria-label="Update download" aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-accent" style={{ width: `${s.percent}%` }} />
          </div>
        )}
        {s.notes && ['available', 'downloading', 'ready'].includes(s.status) && (
          <details className="text-[13px] text-secondary">
            <summary className="cursor-pointer text-primary">What’s new in {s.version}</summary>
            <p className="m-0 mt-2 whitespace-pre-line">{s.notes}</p>
          </details>
        )}
        {s.status === 'available' && !s.inApp && (
          <p className="m-0 text-[12px] text-muted">Download the new version and install it over this one (on macOS, replace PhCapture in Applications). In-app updates on macOS come with signed builds.</p>
        )}
        {error && <p className="m-0 text-[13px] text-warning">! {error}</p>}
      </div>
    </Card>
  )
}
