import { describe, expect, it } from 'vitest'
import { buildReport, emptyResults, summarize } from './report.js'

describe('report', () => {
  it('starts with every test not run', () => {
    expect(summarize(emptyResults())).toEqual({ 'not-run': 4, pass: 0, warn: 0, fail: 0 })
  })

  it('counts results and keeps the environment', () => {
    const results = emptyResults()
    results.screen.status = 'pass'
    results['system-audio'].status = 'fail'
    const report = buildReport({ platform: 'darwin' }, results, new Date('2026-12-16T00:00:00Z'))
    expect(report.summary).toEqual({ 'not-run': 2, pass: 1, warn: 0, fail: 1 })
    expect(report.environment.platform).toBe('darwin')
    expect(report.createdAt).toBe('2026-12-16T00:00:00.000Z')
  })
})
