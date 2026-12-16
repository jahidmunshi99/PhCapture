// Builds the JSON report the tester sends back after running the Lab.

export const TEST_IDS = ['screen', 'microphone', 'system-audio', 'webcam']

export const STATUS = {
  notRun: 'not-run',
  pass: 'pass',
  warn: 'warn',
  fail: 'fail'
}

export function emptyResults() {
  return Object.fromEntries(TEST_IDS.map((id) => [id, { status: STATUS.notRun, notes: [], details: {} }]))
}

export function summarize(results) {
  const counts = { 'not-run': 0, pass: 0, warn: 0, fail: 0 }
  TEST_IDS.forEach((id) => {
    counts[results[id]?.status ?? STATUS.notRun] += 1
  })
  return counts
}

export function buildReport(environment, results, now = new Date()) {
  return {
    schema: 'phcapture-capture-lab-report/1',
    createdAt: now.toISOString(),
    environment,
    summary: summarize(results),
    results
  }
}
