import { describe, expect, it } from 'vitest'
import { computeRms, rmsToPercent } from './audioLevel.js'

describe('computeRms', () => {
  it('is 0 for silence and empty input', () => {
    expect(computeRms(new Float32Array(128))).toBe(0)
    expect(computeRms(new Float32Array(0))).toBe(0)
  })

  it('is 1 for a full-scale square wave', () => {
    const samples = Float32Array.from({ length: 64 }, (_, i) => (i % 2 ? 1 : -1))
    expect(computeRms(samples)).toBeCloseTo(1)
  })
})

describe('rmsToPercent', () => {
  it('maps 0 dB to 100 and -60 dB or lower to 0', () => {
    expect(rmsToPercent(1)).toBe(100)
    expect(rmsToPercent(0.001)).toBe(0)
    expect(rmsToPercent(0)).toBe(0)
  })

  it('maps -30 dB to the middle', () => {
    expect(rmsToPercent(10 ** (-30 / 20))).toBe(50)
  })
})
