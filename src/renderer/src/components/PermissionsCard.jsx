import { ExternalLink } from 'lucide-react'

export const PERMISSION_STATES = {
  granted: { text: 'Granted', mark: '✓', className: 'text-success' },
  'not-required': { text: 'Not required', mark: '✓', className: 'text-success' },
  denied: { text: 'Denied', mark: '✕', className: 'text-danger' },
  restricted: { text: 'Restricted', mark: '✕', className: 'text-danger' },
  'not-determined': { text: 'Not asked', mark: '!', className: 'text-warning' },
  unknown: { text: 'Unknown', mark: '?', className: 'text-muted' }
}

const LABELS = { screen: 'Screen', microphone: 'Microphone', camera: 'Camera' }

// States are shown with a mark and a word, never color alone.
// On macOS the screen entry opens PhCapture's own help, because System Settings can
// show the switch on while macOS still refuses this copy of the app.
export function PermissionsCard({ permissions, platform, onScreenHelp }) {
  const canOpen = (kind) => platform === 'darwin' || (platform === 'win32' && kind !== 'screen')
  return (
    <section aria-label="Permissions" className="flex flex-col gap-2 rounded-xl border border-subtle bg-surface p-3.5">
      <h2 className="m-0 text-xs font-semibold text-secondary">Permissions</h2>
      {!permissions && <p className="m-0 text-xs text-muted">Checking…</p>}
      {permissions &&
        Object.keys(LABELS).map((kind) => {
          const state = PERMISSION_STATES[permissions[kind]] ?? PERMISSION_STATES.unknown
          const needsAction = state.className !== 'text-success' && canOpen(kind)
          return (
            <div key={kind} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-secondary">{LABELS[kind]}</span>
              {needsAction ? (
                <button
                  type="button"
                  onClick={() =>
                    kind === 'screen' && platform === 'darwin' && onScreenHelp ? onScreenHelp() : window.phcapture.permissions.openSettings(kind)
                  }
                  className={`inline-flex items-center gap-1 rounded px-1 hover:underline ${state.className}`}
                  title={`Open ${LABELS[kind].toLowerCase()} privacy settings`}
                >
                  {state.mark} {state.text}
                  <ExternalLink size={11} aria-hidden="true" />
                </button>
              ) : (
                <span className={state.className}>
                  {state.mark} {state.text}
                </span>
              )}
            </div>
          )
        })}
    </section>
  )
}
