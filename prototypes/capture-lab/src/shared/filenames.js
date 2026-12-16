// Builds safe file names for Lab recordings. Shared by main and renderer.

export const ALLOWED_EXTENSIONS = ['webm', 'json']

const TEST_IDS = ['screen', 'microphone', 'system-audio', 'webcam', 'report']

export function isKnownTestId(testId) {
  return TEST_IDS.includes(testId)
}

function pad(value) {
  return String(value).padStart(2, '0')
}

export function timestamp(date = new Date()) {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `_${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
  )
}

// Returns null when the request is not allowed, so callers never write
// a name the renderer made up.
export function buildLabFileName(testId, extension, date = new Date()) {
  if (!isKnownTestId(testId)) return null
  if (!ALLOWED_EXTENSIONS.includes(extension)) return null
  return `phcapture-lab_${testId}_${timestamp(date)}.${extension}`
}
