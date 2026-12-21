import { useEffect, useRef, useState } from 'react'
import { MonitorX, X } from 'lucide-react'
import { Button } from './ui.jsx'

// macOS Screen Recording help. Shown when macOS refuses screen access, which also
// happens after installing a new version: System Settings still shows PhCapture
// switched on, but that switch belongs to the previous copy of the app.
// Mounted only while open, so every opening starts from the first step.
export function ScreenAccessDialog({ onClose }) {
  const firstRef = useRef(null)
  const [step, setStep] = useState('start') // start | asked | failed
  const api = window.phcapture.permissions

  useEffect(() => {
    firstRef.current?.focus()
    const onKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function fix() {
    const result = await api.resetScreen()
    setStep(result.ok ? 'asked' : 'failed')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-8">
      <div role="dialog" aria-modal="true" aria-labelledby="screen-access-title" className="w-full max-w-[560px] rounded-[14px] border border-subtle bg-surface shadow-2xl">
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start gap-3">
            <MonitorX size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
            <div className="min-w-0 flex-1">
              <h2 id="screen-access-title" className="m-0 text-[15px] font-semibold">
                Allow screen recording
              </h2>
              <p className="m-0 mt-1 text-[13px] text-secondary">
                macOS is not letting PhCapture record the screen. If PhCapture already looks switched on in System Settings, that switch belongs to
                the version you had before, so macOS needs to be asked again for this one.
              </p>
            </div>
            <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-secondary hover:bg-elevated hover:text-primary">
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <ol className="m-0 flex list-decimal flex-col gap-1.5 pl-9 text-[13px] text-primary">
            <li>
              Click <strong>Fix permission</strong>. PhCapture clears its old entry and opens System Settings.
            </li>
            <li>
              In <strong>Privacy &amp; Security › Screen &amp; System Audio Recording</strong>, switch <strong>PhCapture</strong> on. If it is not in the
              list, add it with <strong>+</strong> from your Applications folder.
            </li>
            <li>
              Click <strong>Quit &amp; Reopen</strong> (here or in the macOS message).
            </li>
          </ol>

          {step === 'asked' && (
            <p role="status" className="m-0 rounded-lg bg-accent/10 px-3 py-2 text-[13px] text-accent">
              System Settings is open. Switch PhCapture on, then click Quit &amp; Reopen.
            </p>
          )}
          {step === 'failed' && (
            <p role="alert" className="m-0 rounded-lg bg-warning/10 px-3 py-2 text-[13px] text-warning">
              The old entry could not be cleared. In System Settings, select PhCapture, remove it with −, add it again with +, then click Quit &amp;
              Reopen.
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => api.openSettings('screen')}>
              Open System Settings
            </Button>
            <Button onClick={() => api.relaunch()}>Quit &amp; Reopen</Button>
            <Button ref={firstRef} variant="primary" onClick={fix}>
              Fix permission
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
