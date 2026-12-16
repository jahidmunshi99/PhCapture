import { useCallback, useEffect, useState } from 'react'
import { applyTheme, resolveTheme } from './theme.js'

const api = () => window.phcapture

export function useSettings() {
  const [settings, setSettings] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let active = true
    api()
      .settings.get()
      .then((result) => {
        if (!active) return
        if (result.ok) setSettings(result.data)
        else setError(result.error.message)
      })
    const unsubscribe = api().settings.onChange((next) => setSettings(next))
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const update = useCallback(async (patch) => {
    const result = await api().settings.update(patch)
    if (result.ok) {
      setSettings(result.data)
      setError(null)
    } else {
      setError(result.error.message)
    }
    return result
  }, [])

  return { settings, error, update, setSettings }
}

export function useThemeEffect(choice) {
  useEffect(() => {
    if (!choice) return undefined
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => applyTheme(resolveTheme(choice, media.matches))
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [choice])
}

export function usePermissions() {
  const [permissions, setPermissions] = useState(null)

  const refresh = useCallback(async () => {
    const result = await api().permissions.get()
    if (result.ok) setPermissions(result.data)
  }, [])

  useEffect(() => {
    // Re-check when the user comes back from System Settings.
    let active = true
    api()
      .permissions.get()
      .then((result) => active && result.ok && setPermissions(result.data))
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])

  return { permissions, refresh }
}

export function useAppInfo() {
  const [info, setInfo] = useState(null)
  useEffect(() => {
    api()
      .app.getInfo()
      .then((result) => result.ok && setInfo(result.data))
  }, [])
  return info
}
