import { useCallback, useEffect, useRef, useState } from 'react'
import { Sidebar } from './components/Sidebar.jsx'
import { HomePage } from './pages/HomePage.jsx'
import { CapturePage } from './pages/CapturePage.jsx'
import { RecordingsPage } from './pages/RecordingsPage.jsx'
import { SettingsPage } from './pages/SettingsPage.jsx'
import { Editor } from './editor/Editor.jsx'
import { Picker } from './components/Picker.jsx'
import { useAppInfo, usePermissions, useSettings, useThemeEffect } from './lib/hooks.js'
import { useCapture } from './lib/useCapture.js'
import { useToolbar } from './lib/useToolbar.js'
import { useRecording } from './lib/useRecording.js'
import { recordingRequest } from './lib/recordingRequest.js'
import { RecordingResult } from './components/RecordingResult.jsx'
import { ScreenAccessDialog } from './components/ScreenAccessDialog.jsx'
import { hasPendingUpdate, useUpdates } from './components/UpdatesCard.jsx'

const PAGE_IDS = ['home', 'capture', 'recordings', 'settings']

export default function App() {
  const [page, setPage] = useState('home')
  const { settings, error, update, setSettings } = useSettings()
  const { permissions } = usePermissions()
  const appInfo = useAppInfo()
  const updates = useUpdates()
  const [notice, setNotice] = useState(null)
  const [editing, setEditing] = useState(null) // capture shown in the editor
  const unsavedEdits = useRef(false)
  const [recent, setRecent] = useState([])
  const [screenHelp, setScreenHelp] = useState(false) // macOS Screen Recording help

  const recording = useRecording()
  const toolbar = useToolbar()
  useThemeEffect(settings?.theme)

  const refreshRecent = useCallback(async () => {
    const result = await window.phcapture.recent.list()
    if (result.ok) setRecent(result.data)
  }, [])

  useEffect(() => {
    let active = true
    window.phcapture.recent.list().then((result) => active && result.ok && setRecent(result.data))
    return () => {
      active = false
    }
  }, [])

  const capture = useCapture({
    onCaptured: useCallback((data) => {
      setNotice(null)
      setEditing(data)
    }, []),
    onError: useCallback((message) => setNotice(message), [])
  })

  useEffect(() => window.phcapture.permissions.onScreenHelp(() => setScreenHelp(true)), [])
  const closeScreenHelp = useCallback(() => setScreenHelp(false), [])

  useEffect(
    () =>
      window.phcapture.app.onNavigate((target) => {
        if (!PAGE_IDS.includes(target)) return
        setPage(target)
        // The editor covers the pages. Leave it, unless that would throw away drawings.
        if (editing && unsavedEdits.current) setNotice('This screenshot has changes you have not saved. Save or copy it, or close it to discard them.')
        else setEditing(null)
      }),
    [editing]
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

  // Home's Record button: full screen with the saved audio and quality choices.
  // With several displays the setup panel asks which one.
  const quickRecord = useCallback(async () => {
    const displays = await window.phcapture.capture.listDisplays()
    if (!displays.ok) return setNotice(displays.error.message)
    if (displays.data.length !== 1 || !settings) return setPage('capture')
    const result = await recording.start(recordingRequest(settings, { kind: 'display', id: String(displays.data[0].id) }, recording.support))
    if (!result.ok) setNotice(result.error.message)
  }, [recording, settings])

  // Global shortcuts and capture bar buttons that start something (REC-12, TB-02).
  // Stop and pause while recording are handled by the main process directly.
  useEffect(
    () =>
      window.phcapture.shortcuts.onTriggered(async ({ action, displayId }) => {
        if (!settings || capture.busy) return
        if (editing && unsavedEdits.current) {
          // Never throw away drawings for a new capture.
          setNotice('This screenshot has changes you have not saved. Save or copy it, or go to Home to discard them, then try again.')
          window.phcapture.app.showWindow()
          return
        }
        if (editing && ['recordToggle', 'screenshotWindow'].includes(action)) setEditing(null)
        if (action === 'screenshotRegion') capture.region()
        else if (action === 'screenshotFullScreen') capture.fullScreenOf(Number(displayId))
        else if (action === 'screenshotWindow') capture.windowCapture()
        else if (action === 'recordToggle' && ['idle', 'done', 'error'].includes(recording.state.state)) {
          const result = await recording.start(recordingRequest(settings, { kind: 'display', id: displayId }, recording.support))
          if (!result.ok) {
            setNotice(result.error.message)
            window.phcapture.app.showWindow()
          }
        }
      }),
    [editing, settings, capture, recording]
  )

  // The capture bar can start an action before this page has loaded; it is sent once this is known.
  const canRunActions = Boolean(settings && recording.support)
  useEffect(() => {
    if (canRunActions) window.phcapture.shortcuts.ready()
  }, [canRunActions])

  const onUnsavedChange = useCallback((unsaved) => {
    unsavedEdits.current = unsaved
  }, [])

  const dismissRecording = useCallback(() => {
    window.phcapture.recording.command('dismiss')
    refreshRecent()
  }, [refreshRecent])

  if (editing) {
    return (
      <div className="flex h-full flex-col">
        {notice && (
          <p role="alert" className="m-0 bg-warning/10 px-4 py-3 text-[13px] text-warning">
            ! {notice}
          </p>
        )}
        <div className="min-h-0 flex-1">
          <Editor
            key={editing.captureId}
            capture={editing}
            format={settings?.screenshotFormat ?? 'png'}
            onClose={() => {
              setEditing(null)
              setPage('home')
              setNotice(null)
            }}
            onSaved={refreshRecent}
            onUnsavedChange={onUnsavedChange}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full overflow-hidden">
      <Sidebar
        page={page}
        onNavigate={setPage}
        permissions={permissions}
        platform={appInfo?.platform}
        version={appInfo?.version}
        updateAvailable={hasPendingUpdate(updates)}
        onScreenHelp={() => setScreenHelp(true)}
      />
      {/* relative: keeps absolutely positioned children (sr-only inputs) inside the scroll area, so they cannot make the whole window scroll. */}
      <main className="relative min-w-0 flex-1 overflow-y-auto overscroll-none px-8 pb-8 pt-7">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-4">
          {notice && (
            <p role="alert" className="m-0 rounded-lg bg-warning/10 px-4 py-3 text-[13px] text-warning">
              ! {notice}
            </p>
          )}
          {page === 'home' && (
            <HomePage
              onOpenSaveFolder={openSaveFolder}
              capture={capture}
              recent={recent}
              settings={settings}
              recording={recording}
              toolbar={toolbar}
              onQuickRecord={quickRecord}
              onSetUpRecording={() => setPage('capture')}
            />
          )}
          {page === 'capture' && (
            <CapturePage
              capture={capture}
              settings={settings}
              onUpdate={update}
              recording={recording}
              saveFolder={settings?.resolvedSaveFolder}
              onError={setNotice}
            />
          )}
          {page === 'recordings' && (
            <RecordingsPage saveFolder={settings?.resolvedSaveFolder} onOpenSaveFolder={openSaveFolder} recording={recording} onError={setNotice} />
          )}
          {page === 'settings' && (
            <SettingsPage
              settings={settings}
              error={error}
              onUpdate={update}
              onChooseFolder={chooseFolder}
              onResetFolder={resetFolder}
              onOpenSaveFolder={openSaveFolder}
              appInfo={appInfo}
              updates={updates}
            />
          )}
        </div>
      </main>
      {screenHelp && <ScreenAccessDialog onClose={closeScreenHelp} />}
      <RecordingResult
        state={recording.state}
        onDismiss={dismissRecording}
        onRecordAgain={() => {
          dismissRecording()
          setPage('capture')
        }}
      />
      {capture.picker && (
        <Picker
          title={capture.picker.kind === 'display' ? 'Choose a display' : 'Choose a window'}
          items={capture.picker.items}
          loading={capture.picker.loading}
          error={capture.picker.error}
          onPick={capture.pick}
          onClose={capture.closePicker}
        />
      )}
    </div>
  )
}
