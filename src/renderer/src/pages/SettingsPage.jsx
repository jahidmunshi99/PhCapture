import { useState } from 'react'
import { FolderOpen, RotateCcw } from 'lucide-react'
import { START_DELAY_OPTIONS } from '@shared/recording.js'
import { Button, Card, PageHeader, SegmentedControl, SettingsRow, Toggle } from '../components/ui.jsx'
import { ShortcutsCard } from '../components/ShortcutsCard.jsx'
import { UpdateNotice, UpdatesCard } from '../components/UpdatesCard.jsx'
import { DiagnosticsCard } from '../components/DiagnosticsCard.jsx'

const THEME_OPTIONS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' }
]

const FORMAT_OPTIONS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' }
]

export function SettingsPage({ settings, error, onUpdate, onChooseFolder, onResetFolder, onOpenSaveFolder, appInfo, updates }) {
  const [notesOpen, setNotesOpen] = useState(false)
  if (!settings) return <p className="text-secondary">Loading settings…</p>
  const platformName = appInfo?.platform === 'darwin' ? 'macOS' : appInfo?.platform === 'win32' ? 'Windows' : appInfo?.platform

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Settings" />
      <UpdateNotice
        updates={updates}
        onShowDetails={() => {
          setNotesOpen(true)
          document.getElementById('updates')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
        }}
      />
      {error && (
        <p role="alert" className="m-0 rounded-lg bg-danger/10 px-4 py-3 text-[13px] text-danger">
          ✕ {error}
        </p>
      )}

      <Card title="Appearance">
        <SettingsRow title="Theme" description="System follows your computer's light or dark mode.">
          <SegmentedControl label="Theme" value={settings.theme} options={THEME_OPTIONS} onChange={(theme) => onUpdate({ theme })} />
        </SettingsRow>
      </Card>

      <Card title="Saving">
        <SettingsRow title="Save folder" description={settings.resolvedSaveFolder}>
          <Button onClick={onChooseFolder}>Change…</Button>
          {settings.saveFolder && (
            <Button variant="ghost" onClick={onResetFolder} aria-label="Use the default save folder" title="Use the default save folder">
              <RotateCcw size={14} aria-hidden="true" />
            </Button>
          )}
          <Button variant="ghost" onClick={onOpenSaveFolder} aria-label="Open save folder" title="Open save folder">
            <FolderOpen size={14} aria-hidden="true" />
          </Button>
        </SettingsRow>
        <SettingsRow title="Screenshot format" description="PNG keeps full quality. JPEG makes smaller files.">
          <SegmentedControl
            label="Screenshot format"
            value={settings.screenshotFormat}
            options={FORMAT_OPTIONS}
            onChange={(screenshotFormat) => onUpdate({ screenshotFormat })}
          />
        </SettingsRow>
      </Card>

      <Card title="General">
        <SettingsRow title="Open PhCapture when I log in" description="Off by default. Takes effect in installed builds only.">
          <Toggle label="Open PhCapture when I log in" checked={settings.launchAtLogin} onChange={(launchAtLogin) => onUpdate({ launchAtLogin })} />
        </SettingsRow>
      </Card>

      <Card title="Capture bar">
        <SettingsRow
          title="Show the capture bar on the desktop"
          description="A small bar that stays on top of every app, for screenshots, recording and picking a color. Drag it to any corner. It stays when you close this window, and hides itself while capturing or recording."
        >
          <Toggle label="Show the capture bar on the desktop" checked={Boolean(settings.showToolbar)} onChange={(showToolbar) => onUpdate({ showToolbar })} />
        </SettingsRow>
      </Card>

      <Card title="Recording">
        <SettingsRow
          title="Start recording"
          description="After you press Record, a small bar appears. Start with a click on that bar, or let it start by itself after 3 or 5 seconds."
        >
          <SegmentedControl
            label="Start recording"
            value={settings.recordStartDelay ?? 0}
            options={START_DELAY_OPTIONS}
            onChange={(recordStartDelay) => onUpdate({ recordStartDelay })}
          />
        </SettingsRow>
        <SettingsRow
          title="Show my camera while recording"
          description="When the webcam is on, a small camera bubble shows your face on the screen while you record, in the same place as in the video."
        >
          <Toggle
            label="Show my camera while recording"
            checked={settings.webcamPreview !== false}
            onChange={(webcamPreview) => onUpdate({ webcamPreview })}
          />
        </SettingsRow>
      </Card>

      <ShortcutsCard shortcuts={settings.shortcuts} platform={appInfo?.platform} onUpdate={onUpdate} />

      <UpdatesCard settings={settings} onUpdate={onUpdate} updates={updates} detailsOpen={notesOpen} />

      <DiagnosticsCard />

      {appInfo && (
        <Card title="About">
          <p className="m-0 text-[13px] text-secondary">
            PhCapture {appInfo.version} · {platformName} ({appInfo.arch}) · Electron {appInfo.electron}
          </p>
          <p className="m-0 mt-2 text-[13px] text-secondary">
            Local-first: PhCapture has no account, no telemetry and no cloud upload. The only network request is the update check, which you can turn off above.
          </p>
          <p className="m-0 mt-2 text-[13px] text-secondary">
            Free and open source under the MIT licence.{' '}
            <button type="button" className="text-accent hover:underline" onClick={() => window.phcapture.app.openNotices()}>
              Open-source notices
            </button>
          </p>
        </Card>
      )}
    </div>
  )
}
