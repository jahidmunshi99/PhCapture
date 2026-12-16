import { useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar.jsx'
import { Overview } from './tests/Overview.jsx'
import { ScreenTest } from './tests/ScreenTest.jsx'
import { MicrophoneTest } from './tests/MicrophoneTest.jsx'
import { SystemAudioTest } from './tests/SystemAudioTest.jsx'
import { WebcamTest } from './tests/WebcamTest.jsx'
import { ReportPage } from './tests/ReportPage.jsx'
import { emptyResults } from './lib/report.js'

export default function App() {
  const [page, setPage] = useState('overview')
  const [environment, setEnvironment] = useState(null)
  const [results, setResults] = useState(emptyResults)
  const [source, setSource] = useState(null)

  useEffect(() => {
    window.lab.getEnvironment().then((result) => {
      if (result.ok) setEnvironment(result.data)
    })
  }, [])

  const resultProps = (id) => ({
    result: results[id],
    onResult: (next) => setResults((current) => ({ ...current, [id]: next })),
    source,
    onSource: setSource,
    platform: environment?.platform
  })

  return (
    <div className="flex h-full">
      <Sidebar page={page} onNavigate={setPage} results={results} />
      <main className="min-w-0 flex-1 overflow-y-auto px-9 py-8">
        <div className="mx-auto max-w-[1040px]">
          {page === 'overview' && <Overview environment={environment} onNavigate={setPage} />}
          {page === 'screen' && <ScreenTest {...resultProps('screen')} />}
          {page === 'microphone' && <MicrophoneTest {...resultProps('microphone')} />}
          {page === 'system-audio' && <SystemAudioTest {...resultProps('system-audio')} />}
          {page === 'webcam' && <WebcamTest {...resultProps('webcam')} />}
          {page === 'report' && <ReportPage environment={environment} results={results} />}
        </div>
      </main>
    </div>
  )
}
