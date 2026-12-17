import { useEffect, useState } from 'react'

// Elapsed recording time from the state the main process sends:
// activeMs (finished stretches) plus the running stretch since runningSince.
export function elapsedFor(state, now) {
  if (!state) return 0
  return (state.activeMs ?? 0) + (state.runningSince ? Math.max(0, now - state.runningSince) : 0)
}

export function useRecordingClock(state) {
  const [now, setNow] = useState(() => Date.now())
  const running = Boolean(state?.runningSince)
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [running])
  // When paused, runningSince is null and now is not used.
  return elapsedFor(state, now)
}
