import { useEffect, useState } from 'react'
import { ArrowUpCircle, Download, ExternalLink, RefreshCw, RotateCw } from 'lucide-react'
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

/** True when a new version waits for the user (the Settings badge and notice). */
export function hasPendingUpdate(state) {
  return ['available', 'downloading', 'ready'].includes(state?.status)
}

// The one button that moves an update forward: download (Windows), open the
// download page (macOS until builds are signed) or restart and install.
function UpdateAction({ state, run }) {
  const api = window.phcapture.updates
  if (state.status === 'available') {
    return state.inApp ? (
      <Button variant="primary" onClick={() => run(api.download)}>
        <Download size={14} aria-hidden="true" /> Download update
      </Button>
    ) : (
      <Button variant="primary" onClick={() => run(api.download)}>
        <ExternalLink size={14} aria-hidden="true" /> Open download page
      </Button>
    )
  }
  if (state.status === 'ready') {
    return (
      <Button variant="primary" onClick={() => run(api.install)}>
        <RotateCw size={14} aria-hidden="true" /> Restart and update
      </Button>
    )
  }
  return null
}

function useRun() {
  const [error, setError] = useState(null)
  const run = async (task) => {
    const result = await task()
    setError(result.ok ? null : result.error.message)
  }
  return [error, run]
}

// The notice at the top of Settings while a new version is waiting.
export function UpdateNotice({ updates, onShowDetails }) {
  const [error, run] = useRun()
  if (!hasPendingUpdate(updates)) return null
  const s = updates
  const text =
    s.status === 'ready'
      ? `PhCapture ${s.version} is downloaded and ready to install.`
      : s.status === 'downloading'
        ? `Downloading PhCapture ${s.version}… ${s.percent}%`
        : `PhCapture ${s.version} is available. You have ${s.currentVersion}.`
  return (
    <section aria-label="Update available" className="flex flex-col gap-2 rounded-[14px] border border-accent/40 bg-accent/10 px-4 py-3">
      <div className="flex items-center gap-3">
        <ArrowUpCircle size={20} className="shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="m-0 text-[14px] font-semibold">A new version of PhCapture is available</p>
          <p role="status" className="m-0 text-[13px] text-secondary">
            {text}
          </p>
        </div>
        <Button onClick={onShowDetails}>What’s new</Button>
        <UpdateAction state={s} run={run} />
      </div>
      {error && <p className="m-0 text-[13px] text-warning">! {error}</p>}
    </section>
  )
}

function lastCheckedText(iso) {
  if (!iso) return 'Not checked yet.'
  return `Last checked ${new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}.`
}

// Settings › Updates: automatic checks on or off, check now, then download and
// install (Windows) or open the download page (macOS until builds are signed).
export function UpdatesCard({ settings, onUpdate, updates, detailsOpen }) {
  const [error, run] = useRun()
  const api = window.phcapture.updates
  const s = updates
  if (!s) return null

  let status
  const action = <UpdateAction state={s} run={run} />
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
      break
    case 'downloading':
      status = `Downloading PhCapture ${s.version}… ${s.percent}%`
      break
    case 'ready':
      status = `PhCapture ${s.version} is ready. PhCapture will close, install it and open again.`
      break
    case 'error':
      status = s.error
      break
    default:
      status = lastCheckedText(s.lastChecked)
  }

  const canCheck = !['unsupported', 'checking', 'downloading'].includes(s.status)

  return (
    <Card id="updates" title="Updates" actions={s.status === 'available' || s.status === 'ready' ? <Badge tone="accent">New version</Badge> : null}>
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
          <details key={detailsOpen ? 'open' : 'closed'} open={detailsOpen} className="text-[13px] text-secondary">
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
