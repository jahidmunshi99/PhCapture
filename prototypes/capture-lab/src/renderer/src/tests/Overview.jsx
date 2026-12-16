import { ExternalLink } from 'lucide-react'
import { Button, Card } from '../components/ui.jsx'
import { TestPage } from './TestPage.jsx'

const PERMISSION_LABELS = {
  granted: { text: '✓ Granted', className: 'text-success' },
  'not-required': { text: '✓ Not required', className: 'text-success' },
  denied: { text: '✕ Denied', className: 'text-danger' },
  restricted: { text: '✕ Restricted', className: 'text-danger' },
  'not-determined': { text: '! Not asked yet', className: 'text-warning' },
  unknown: { text: '? Unknown', className: 'text-muted' }
}

function osName(platform) {
  if (platform === 'darwin') return 'macOS'
  if (platform === 'win32') return 'Windows'
  return platform
}

export function Overview({ environment, onNavigate }) {
  if (!environment) return <p className="text-secondary">Loading system details…</p>
  const rows = [
    ['Operating system', `${osName(environment.platform)} ${environment.systemVersion} (${environment.arch})`],
    ['Electron / Chromium', `${environment.versions.electron} / ${environment.versions.chrome}`],
    ['Build', environment.packaged ? 'Packaged app' : 'Development mode'],
  ]
  return (
    <TestPage
      title="Capture Lab"
      description="This test app checks the riskiest parts of PhCapture on your computer before we build the real app. Run each test, then save the report and send it to Claude."
    >
      <div className="grid grid-cols-2 gap-5">
        <Card title="This computer">
          <dl className="m-0 grid grid-cols-[160px_1fr] gap-y-2.5 text-[13px]">
            {rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-secondary">{label}</dt>
                <dd className="m-0">{value}</dd>
              </div>
            ))}
          </dl>
          {!environment.packaged && (
            <p className="mb-0 mt-4 text-[13px] text-warning">
              ! Development mode. macOS permissions apply to your terminal app here, so final results must come from the packaged app.
            </p>
          )}
        </Card>
        <Card title="Permissions">
          <div className="flex flex-col gap-3 text-[13px]">
            {['screen', 'microphone', 'camera'].map((kind) => {
              const status = PERMISSION_LABELS[environment.permissions[kind]] ?? PERMISSION_LABELS.unknown
              return (
                <div key={kind} className="flex items-center justify-between gap-3">
                  <span className="capitalize text-secondary">{kind}</span>
                  <span className="flex items-center gap-3">
                    <span className={status.className}>{status.text}</span>
                    <Button variant="ghost" className="h-8 px-2" onClick={() => window.lab.openPrivacySettings(kind)} aria-label={`Open ${kind} privacy settings`}>
                      <ExternalLink size={14} aria-hidden="true" />
                    </Button>
                  </span>
                </div>
              )
            })}
            <p className="m-0 text-xs text-muted">System audio permission on macOS can only be checked by running the System audio test.</p>
          </div>
        </Card>
      </div>
      <Card title="How to run the tests">
        <ol className="m-0 flex flex-col gap-2 pl-5 text-[13px] text-secondary">
          <li>Run <strong className="text-primary">Screen capture</strong> once with a display and once with a window.</li>
          <li>Run <strong className="text-primary">Microphone</strong> and speak while it records.</li>
          <li>Play music or a video, then run <strong className="text-primary">System audio</strong>.</li>
          <li>Run <strong className="text-primary">Webcam overlay</strong> and check the circle in the playback.</li>
          <li>Open <strong className="text-primary">Report</strong>, save it, and send the file to Claude.</li>
        </ol>
        <div className="mt-4">
          <Button variant="primary" onClick={() => onNavigate('screen')}>Start with Screen capture</Button>
        </div>
      </Card>
    </TestPage>
  )
}
