// Audio level helpers. The pure functions are unit tested; the meter wraps Web Audio.

// Root-mean-square of time-domain samples in the range -1..1.
export function computeRms(samples) {
  if (!samples || samples.length === 0) return 0
  let sum = 0
  for (let i = 0; i < samples.length; i += 1) sum += samples[i] * samples[i]
  return Math.sqrt(sum / samples.length)
}

// Maps RMS to a 0..100 meter value on a -60 dB..0 dB scale.
export function rmsToPercent(rms) {
  if (rms <= 0) return 0
  const db = 20 * Math.log10(rms)
  const clamped = Math.max(-60, Math.min(0, db))
  return Math.round(((clamped + 60) / 60) * 100)
}

// A level this high means real sound arrived, not just silence or noise floor.
export const SOUND_DETECTED_PERCENT = 25

export function createLevelMeter(stream, onLevel) {
  const context = new AudioContext()
  const source = context.createMediaStreamSource(stream)
  const analyser = context.createAnalyser()
  analyser.fftSize = 2048
  source.connect(analyser)
  const buffer = new Float32Array(analyser.fftSize)
  let peak = 0
  let frame = 0

  const tick = () => {
    analyser.getFloatTimeDomainData(buffer)
    const level = rmsToPercent(computeRms(buffer))
    peak = Math.max(peak, level)
    onLevel(level, peak)
    frame = requestAnimationFrame(tick)
  }
  tick()

  return {
    getPeak: () => peak,
    stop: () => {
      cancelAnimationFrame(frame)
      source.disconnect()
      context.close()
    }
  }
}
