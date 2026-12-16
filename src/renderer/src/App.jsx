import { useCallback, useEffect, useState } from 'react'
import { Sidebar } from './components/Sidebar.jsx'
import { HomePage } from './pages/HomePage.jsx'
import { CapturePage } from './pages/CapturePage.jsx'
import { RecordingsPage } from './pages/RecordingsPage.jsx'
import { SettingsPage } from './pages/SettingsPage.jsx'
import { useAppInfo, usePermissions, useSettings, useThemeEffect } from './lib/hooks.js'

const PAGE_IDS = ['home', 'capture', 'recordings', 'settings']

export default function App() {
  const [page, setPage] = useState('home')
  const { settings, error, update, setSettings } = useSettings()
  const { permissions } = usePermissions()
  const appInfo = useAppInfo()
  const [notice, setNotice] = useState(null)

  useThemeEffect(settings?.theme)

  useEffect(
    () =>
      window.phcapture.app.onNavigate((target) => {
        if (PAGE_IDS.includes(target)) setPage(target)
      }),
    []
  )

  const openSaveFolder = useCallback(async () => {
    const result = await window.phcapture.files.openSaveFolder()
    setNotice(result.ok ? null : `Could not open the folder: ${result.error.message}`)
  }, [])

  const chooseFolder = useCallback(async () => {
    const result = await window.phcapture.settings.chooseSaveFolder()
    if (result.ok && !result.data.canceled) setSettings(result.data.settings)
  }, [setSettings])

  const resetFolder = useCallback(async () => {
    const result = await window.phcapture.settings.resetSaveFolder()
    if (result.ok) setSettings(result.data)
  }, [setSettings])

  return (
    <div className="flex h-full">
      <Sidebar page={page} onNavigate={setPage} permissions={permissions} platform={appInfo?.platform} />
      <main className="min-w-0 flex-1 overflow-y-auto px-9 py-8">
        <div className="mx-auto flex max-w-[1040px] flex-col gap-4">
          {notice && (
            <p role="alert" className="m-0 rounded-lg bg-warning/10 px-4 py-3 text-[13px] text-warning">
              ! {notice}
            </p>
          )}
          {page === 'home' && <HomePage onOpenSaveFolder={openSaveFolder} />}
          {page === 'capture' && <CapturePage />}
          {page === 'recordings' && <RecordingsPage saveFolder={settings?.resolvedSaveFolder} onOpenSaveFolder={openSaveFolder} />}
          {page === 'settings' && (
            <SettingsPage
              settings={settings}
              error={error}
              onUpdate={update}
              onChooseFolder={chooseFolder}
              onResetFolder={resetFolder}
              onOpenSaveFolder={openSaveFolder}
              appInfo={appInfo}
            />
          )}
        </div>
      </main>
    </div>
  )
}
