import { useCallback, useEffect, useState } from 'react'

// Recording state from the main process, plus the library and interrupted recordings.
export function useRecording() {
  const api = window.phcapture.recording
  const [state, setState] = useState({ state: 'idle' })
  const [support, setSupport] = useState(null)
  const [library, setLibrary] = useState([])
  const [recoverable, setRecoverable] = useState([])

  const refresh = useCallback(async () => {
    const [lib, rec] = await Promise.all([api.library(), api.recoverList()])
    if (lib.ok) setLibrary(lib.data)
    if (rec.ok) setRecoverable(rec.data)
  }, [api])

  useEffect(() => {
    let active = true
    api.getState().then((result) => active && result.ok && setState(result.data))
    api.support().then((result) => active && result.ok && setSupport(result.data))
    Promise.all([api.library(), api.recoverList()]).then(([lib, rec]) => {
      if (!active) return
      if (lib.ok) setLibrary(lib.data)
      if (rec.ok) setRecoverable(rec.data)
    })
    const unsubscribe = api.onState((next) => {
      setState(next)
      if (next.state === 'done' || next.state === 'error') refresh()
    })
    return () => {
      active = false
      unsubscribe()
    }
  }, [api, refresh])

  const start = useCallback((request) => api.start(request), [api])
  const command = useCallback((cmd) => api.command(cmd), [api])

  return { state, support, library, recoverable, refresh, start, command }
}

// Microphones with friendly names and a live level for the chosen one (AUD-01).
// Names only appear after the first permission grant, so access is asked first.
export function useMicrophones(enabled, deviceId) {
  const [devices, setDevices] = useState([])
  const [level, setLevel] = useState(0)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!enabled) return undefined
    let active = true
    let stream = null
    let context = null
    let frame = 0
    ;(async () => {
      try {
        const asked = await window.phcapture.recording.askMicrophone()
        if (asked.ok && !asked.data.granted) throw Object.assign(new Error('denied'), { name: 'NotAllowedError' })
        stream = await navigator.mediaDevices.getUserMedia({
          audio: deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : true,
          video: false
        })
        if (!active) return
        const list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput')
        if (!active) return
        setDevices(list.map((d, i) => ({ id: d.deviceId || 'default', name: d.label || `Microphone ${i + 1}` })))
        setError(null)
        context = new AudioContext()
        const analyser = context.createAnalyser()
        analyser.fftSize = 1024
        context.createMediaStreamSource(stream).connect(analyser)
        const data = new Float32Array(analyser.fftSize)
        const tick = () => {
          analyser.getFloatTimeDomainData(data)
          let peak = 0
          for (const v of data) peak = Math.max(peak, Math.abs(v))
          setLevel(peak)
          frame = requestAnimationFrame(tick)
        }
        tick()
      } catch (err) {
        if (!active) return
        setError(
          err?.name === 'NotAllowedError'
            ? 'Microphone access is off. Allow it in your system privacy settings.'
            : err?.name === 'OverconstrainedError' || err?.name === 'NotFoundError'
              ? 'That microphone is not connected.'
              : `The microphone could not be opened (${err?.name ?? 'error'}).`
        )
      }
    })()
    return () => {
      active = false
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((t) => t.stop())
      context?.close().catch(() => {})
      setLevel(0)
    }
  }, [enabled, deviceId])

  return { devices, level, error }
}
