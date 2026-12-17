import { app, shell } from 'electron'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import electronUpdater from 'electron-updater'
import { canInstallInApp, isCheckDue, plainReleaseNotes, releasePageUrl } from '@shared/updates.js'

// Updates from the official GitHub releases (12-GITHUB-AND-RELEASES.md §9).
// - The user can turn automatic checks off in Settings; "Check now" always works.
// - Nothing is downloaded without the user pressing Download.
// - Windows installs the new version in the app (electron-updater checks the
//   file's SHA-512 from the release). macOS builds are not signed yet, and
//   macOS refuses to update unsigned apps in place, so there the button opens
//   the release page to download the new version by hand.
// - Development builds do not check, unless a test feed is given (tests only).

const { autoUpdater } = electronUpdater
const FIRST_CHECK_DELAY_MS = 10000

export function createUpdater({ getSettings, send, isBusy }) {
  const testFeed = !app.isPackaged ? process.env.PHCAPTURE_UPDATE_TEST_FEED : null
  const supported = app.isPackaged || Boolean(testFeed)
  const inApp = canInstallInApp(process.platform, Boolean(process.env.APPIMAGE))
  const stateFile = () => join(app.getPath('userData'), 'update-check.json')
  let state = {
    status: supported ? 'idle' : 'unsupported',
    currentVersion: app.getVersion(),
    version: null,
    notes: '',
    percent: 0,
    error: null,
    inApp,
    releaseUrl: null,
    lastChecked: null
  }
  let checking = null

  function set(patch) {
    state = { ...state, ...patch }
    send(state)
  }

  if (supported) {
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = false
    autoUpdater.allowDowngrade = false
    // Beta builds also see beta releases; stable builds see stable releases only.
    autoUpdater.allowPrerelease = app.getVersion().includes('-')
    autoUpdater.logger = null
    if (testFeed) {
      autoUpdater.forceDevUpdateConfig = true
      autoUpdater.setFeedURL({ provider: 'generic', url: testFeed })
    }
    autoUpdater.on('update-available', (info) =>
      set({ status: 'available', version: info.version, notes: plainReleaseNotes(info.releaseNotes), releaseUrl: releasePageUrl(info.version), error: null })
    )
    autoUpdater.on('update-not-available', () => set({ status: 'up-to-date', version: null, error: null }))
    autoUpdater.on('download-progress', (progress) => set({ status: 'downloading', percent: Math.round(progress.percent ?? 0) }))
    autoUpdater.on('update-downloaded', () => set({ status: 'ready', percent: 100 }))
    autoUpdater.on('error', (error) => set({ status: 'error', error: friendlyError(error) }))
  }

  async function readLastChecked() {
    try {
      const saved = JSON.parse(await readFile(stateFile(), 'utf8'))
      return typeof saved.lastChecked === 'string' ? saved.lastChecked : null
    } catch {
      return null
    }
  }

  async function check() {
    if (!supported) return state
    if (checking) return checking
    checking = (async () => {
      set({ status: 'checking', error: null })
      try {
        await autoUpdater.checkForUpdates()
      } catch (error) {
        set({ status: 'error', error: friendlyError(error) })
      }
      const lastChecked = new Date().toISOString()
      set({ lastChecked })
      await writeFile(stateFile(), JSON.stringify({ lastChecked }), 'utf8').catch(() => {})
      return state
    })().finally(() => {
      checking = null
    })
    return checking
  }

  async function download() {
    if (state.status !== 'available') return state
    if (!inApp) {
      // macOS (unsigned) and other builds: open the release to download it by hand.
      await shell.openExternal(state.releaseUrl ?? releasePageUrl(null))
      return state
    }
    set({ status: 'downloading', percent: 0 })
    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      set({ status: 'error', error: friendlyError(error) })
    }
    return state
  }

  function install() {
    if (state.status !== 'ready') return { ok: false, message: 'No update is ready to install.' }
    if (isBusy()) return { ok: false, message: 'Finish or stop the recording first.' }
    // Closes PhCapture, runs the installer and opens the new version.
    setImmediate(() => autoUpdater.quitAndInstall(false, true))
    return { ok: true }
  }

  // At launch: check once a day when automatic checks are on.
  async function start() {
    state = { ...state, lastChecked: await readLastChecked() }
    if (!supported) return
    setTimeout(() => {
      if (getSettings().checkForUpdates && isCheckDue(state.lastChecked, Date.now())) check()
    }, FIRST_CHECK_DELAY_MS).unref?.()
  }

  return { getState: () => state, check, download, install, start }
}

function friendlyError(error) {
  const message = String(error?.message ?? error ?? '')
  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|ENETUNREACH|net::ERR_/i.test(message)) return 'Could not reach GitHub. Check your internet connection and try again.'
  if (/404|Cannot find latest|No published versions/i.test(message)) return 'No release is published yet.'
  if (/sha512|checksum/i.test(message)) return 'The downloaded update did not match its checksum, so it was not installed.'
  return 'The update check failed. Try again later.'
}
