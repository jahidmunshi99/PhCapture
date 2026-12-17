import { useState } from 'react'
import { ClipboardCopy, FileText, Save, X } from 'lucide-react'
import { Button, Card, SettingsRow } from './ui.jsx'

function hasWebGL() {
  try {
    const probe = document.createElement('canvas')
    return probe.getContext('webgl2') || probe.getContext('webgl') ? 'yes' : 'no'
  } catch {
    return 'no'
  }
}

// Settings › Help: a diagnostic report made only on request, shown in full
// before it is copied or saved (09-SECURITY-AND-PRIVACY.md §5).
export function DiagnosticsCard() {
  const api = window.phcapture.diagnostics
  const [report, setReport] = useState(null)
  const [message, setMessage] = useState(null)

  async function create() {
    setMessage(null)
    const result = await api.create({ webgl: hasWebGL() })
    if (result.ok) setReport(result.data.text)
    else setMessage(result.error.message)
  }

  async function copy() {
    const result = await api.copy()
    setMessage(result.ok ? 'Copied to the clipboard.' : result.error.message)
  }

  async function save() {
    const result = await api.save()
    if (!result.ok) setMessage(result.error.message)
    else if (!result.data.canceled) setMessage('Saved.')
  }

  return (
    <Card title="Help">
      <SettingsRow
        title="Diagnostic report"
        description="For bug reports. Shows your PhCapture and system details first; nothing is sent anywhere. No screenshots, sound or video, and your user name and folders are hidden."
      >
        <Button onClick={create}>
          <FileText size={14} aria-hidden="true" /> Create report…
        </Button>
      </SettingsRow>
      {report && (
        <div className="mt-4 flex flex-col gap-3">
          <pre aria-label="Diagnostic report" tabIndex={0} className="m-0 max-h-72 overflow-auto rounded-lg border border-subtle bg-elevated p-3 font-mono text-[12px] leading-5 text-secondary">
            {report}
          </pre>
          <div className="flex items-center gap-2">
            <Button onClick={copy}>
              <ClipboardCopy size={14} aria-hidden="true" /> Copy
            </Button>
            <Button onClick={save}>
              <Save size={14} aria-hidden="true" /> Save as…
            </Button>
            <Button variant="ghost" onClick={() => setReport(null)}>
              <X size={14} aria-hidden="true" /> Close
            </Button>
            {message && (
              <span role="status" className="text-[13px] text-secondary">
                {message}
              </span>
            )}
          </div>
        </div>
      )}
      {!report && message && <p className="m-0 mt-3 text-[13px] text-warning">! {message}</p>}
    </Card>
  )
}
