import { useCallback, useState } from 'react'

// Starts captures and manages the display and window pickers.
export function useCapture({ onCaptured, onError }) {
  const [picker, setPicker] = useState(null) // { kind, items, loading, error }
  const [busy, setBusy] = useState(false)
  const api = () => window.phcapture.capture

  const run = useCallback(
    async (task) => {
      setBusy(true)
      try {
        const result = await task()
        if (!result.ok) onError(result.error.message)
        else if (!result.data.canceled) onCaptured(result.data)
      } finally {
        setBusy(false)
      }
    },
    [onCaptured, onError]
  )

  const fullScreen = useCallback(async () => {
    const displays = await api().listDisplays()
    if (!displays.ok) return onError(displays.error.message)
    if (displays.data.length <= 1) return run(() => api().fullScreen(displays.data[0]?.id))
    // Several displays: let the user choose (SCR-05).
    setPicker({
      kind: 'display',
      loading: false,
      items: displays.data.map((d) => ({ id: d.id, name: d.name, placeholder: d.primary ? 'Main display' : 'Display' }))
    })
  }, [onError, run])

  const windowCapture = useCallback(async () => {
    setPicker({ kind: 'window', loading: true, items: [] })
    const windows = await api().listWindows()
    setPicker((current) =>
      current?.kind === 'window'
        ? { kind: 'window', loading: false, items: windows.ok ? windows.data : [], error: windows.ok ? null : windows.error.message }
        : current
    )
  }, [])

  const region = useCallback(() => run(() => api().region()), [run])

  // A given display, without asking (used by the global shortcut).
  const fullScreenOf = useCallback((displayId) => run(() => api().fullScreen(displayId)), [run])

  const pick = useCallback(
    (item) => {
      const kind = picker?.kind
      setPicker(null)
      if (kind === 'display') run(() => api().fullScreen(item.id))
      if (kind === 'window') run(() => api().window(item.id))
    },
    [picker, run]
  )

  return { picker, busy, fullScreen, fullScreenOf, region, windowCapture, pick, closePicker: () => setPicker(null) }
}
