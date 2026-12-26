import { useCallback, useEffect, useState } from 'react'

// Whether the capture bar is open right now (null until known), and showing or closing it.
export function useToolbar() {
  const [open, setOpenState] = useState(null)

  useEffect(() => {
    let active = true
    window.phcapture.toolbar.isOpen().then((result) => active && result.ok && setOpenState(result.data))
    const off = window.phcapture.toolbar.onChange(setOpenState)
    return () => {
      active = false
      off()
    }
  }, [])

  const setOpen = useCallback(async (value) => {
    const result = await window.phcapture.toolbar.setOpen(value)
    if (result.ok) setOpenState(result.data)
  }, [])

  return { open, setOpen }
}
