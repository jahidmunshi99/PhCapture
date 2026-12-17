// Pure helpers for the update feature (see src/main/updates.js).

export const RELEASES_URL = 'https://github.com/jahidmunshi99/PhCapture/releases'
const DAY_MS = 24 * 60 * 60 * 1000

// Windows (NSIS installer) and Linux AppImage can replace themselves. macOS
// builds are not signed yet, and macOS only updates signed apps in place.
export function canInstallInApp(platform, isAppImage = false) {
  return platform === 'win32' || (platform === 'linux' && isAppImage)
}

export function isCheckDue(lastChecked, now) {
  const last = Date.parse(lastChecked ?? '')
  return !Number.isFinite(last) || now - last >= DAY_MS || last > now
}

// Only links to the official repository are ever built.
export function releasePageUrl(version) {
  const clean = typeof version === 'string' && /^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(version) ? version : null
  return clean ? `${RELEASES_URL}/tag/v${clean}` : RELEASES_URL
}

// GitHub release notes arrive as HTML (or a list of notes). Settings shows plain text.
export function plainReleaseNotes(notes, maxLength = 1200) {
  let text = ''
  if (Array.isArray(notes)) text = notes.map((n) => n?.note ?? '').join('\n\n')
  else if (typeof notes === 'string') text = notes
  text = text
    .replace(/<\s*(br|\/p|\/li|\/h[1-6])\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.length > maxLength ? `${text.slice(0, maxLength - 1).trimEnd()}…` : text
}
