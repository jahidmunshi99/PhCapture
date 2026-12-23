import { globalShortcut, screen } from 'electron'
import { SHORTCUT_ACTIONS } from '@shared/shortcuts.js'

// Global keyboard shortcuts (REC-12). They work while PhCapture is in the
// background. If another app already owns a combination, registration fails;
// that is reported to the Settings page as a conflict instead of failing silently.
//
// While recording, stop and pause are handled here directly, and so is Start
// when the recording bar is waiting for it. Starting a
// recording or a screenshot goes to the main window, which runs the same steps
// as its buttons.
export function createShortcutManager({ getRecording, sendToInterface, pickColor }) {
  let status = {} // action id -> { accelerator, registered }
  let current = {}
  let editing = false

  function run(action) {
    const recording = getRecording()
    if (recording?.isRecording()) {
      if (action === 'recordToggle') recording.command(recording.isWaitingToStart() ? 'start' : 'stop')
      else if (action === 'pauseResume') recording.command(recording.isPaused() ? 'resume' : 'pause')
      // Screenshots and the color picker wait until the recording is finished.
      return
    }
    if (action === 'pauseResume') return
    if (action === 'pickColor') {
      pickColor()
      return
    }
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    sendToInterface({ action, displayId: String(display.id) })
  }

  function apply(shortcuts) {
    current = shortcuts ?? {}
    globalShortcut.unregisterAll()
    // While the user is choosing a new shortcut in Settings, nothing is
    // registered, so the keys reach that field instead of running an action.
    if (editing) return status
    status = {}
    for (const { id } of SHORTCUT_ACTIONS) {
      const accelerator = shortcuts?.[id] ?? ''
      if (!accelerator) {
        status[id] = { accelerator: '', registered: false }
        continue
      }
      let registered = false
      try {
        registered = globalShortcut.register(accelerator, () => run(id))
      } catch (error) {
        console.warn(`[shortcuts] ${accelerator} could not be registered:`, error.message)
      }
      status[id] = { accelerator, registered }
    }
    return status
  }

  return {
    apply,
    // Also used by the capture bar, so its buttons do exactly what the shortcuts do.
    run,
    status: () => status,
    setEditing(value) {
      if (value === editing) return status
      editing = value
      if (editing) globalShortcut.unregisterAll()
      else apply(current)
      return status
    },
    dispose: () => globalShortcut.unregisterAll()
  }
}
