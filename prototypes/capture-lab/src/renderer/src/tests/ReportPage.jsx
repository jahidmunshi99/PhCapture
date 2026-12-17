import { useState } from 'react'
import { Copy, FolderOpen, Save } from 'lucide-react'
import { Button, Card, Notes, StatusBadge } from '../components/ui.jsx'
import { PAGES } from '../components/Sidebar.jsx'
import { TestPage } from './TestPage.jsx'
import { buildReport, TEST_IDS } from '../lib/report.js'

export function ReportPage({ environment, results }) {
  const [message, setMessage] = useState(null)
  const report = buildReport(environment, results)
  const json = JSON.stringify(report, null, 2)

  const save = async () => {
    const result = await window.lab.saveFile('report', 'json', new TextEncoder().encode(json))
    setMessage(result.ok ? `Saved ${result.data.fileName} in Videos › PhCapture Lab.` : `Could not save: ${result.error.message}`)
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json)
      setMessage('Report copied. Paste it into the chat with Claude.')
    } catch {
      setMessage('Copy failed. Use Save report instead.')
    }
  }

  return (
    <TestPage
      title="Report"
      description="The report has your system details and each test result. It contains no recordings and no personal files."
    >
      <Card
        title="Results"
        actions={
          <div className="flex gap-2">
            <Button variant="primary" onClick={save}>
              <Save size={14} aria-hidden="true" /> Save report
            </Button>
            <Button onClick={copy}>
              <Copy size={14} aria-hidden="true" /> Copy
            </Button>
            <Button onClick={() => window.lab.openFolder()}>
              <FolderOpen size={14} aria-hidden="true" /> Open folder
            </Button>
          </div>
        }
      >
        <div className="flex flex-col divide-y divide-subtle">
          {TEST_IDS.map((id) => (
            <div key={id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between">
                <span className="font-medium">{PAGES.find((p) => p.id === id)?.label}</span>
                <StatusBadge status={results[id].status} />
              </div>
              <Notes notes={results[id].notes} />
            </div>
          ))}
        </div>
        {message && <p className="mb-0 mt-4 text-[13px] text-accent">{message}</p>}
      </Card>
    </TestPage>
  )
}
