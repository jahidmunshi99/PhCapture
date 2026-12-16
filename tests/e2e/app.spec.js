import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const appDir = join(import.meta.dirname, '../..')

let userData

async function launch() {
  const args = [appDir]
  if (process.platform === 'linux') args.push('--no-sandbox')
  const app = await electron.launch({
    executablePath: electronPath,
    args,
    env: { ...process.env, PHCAPTURE_USER_DATA: userData, ELECTRON_RENDERER_URL: '' }
  })
  const page = await app.firstWindow()
  await page.getByRole('heading', { name: 'Home' }).waitFor()
  return { app, page }
}

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'phcapture-e2e-'))
})

test.afterEach(async () => {
  // Windows can hold Chromium files open for a moment after the app quits.
  await rm(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
})

test('starts on Home with a locked-down renderer', async () => {
  const { app, page } = await launch()
  await expect(page).toHaveTitle('PhCapture')
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled()

  const exposed = await page.evaluate(() => ({
    require: typeof window.require,
    process: typeof window.process,
    api: Object.keys(window.phcapture).sort()
  }))
  expect(exposed).toEqual({ require: 'undefined', process: 'undefined', api: ['app', 'capture', 'files', 'permissions', 'recent', 'recording', 'screenshot', 'settings'] })

  // The main process refuses fields the page may not set.
  const refused = await page.evaluate(() => window.phcapture.settings.update({ saveFolder: '/tmp/evil' }))
  expect(refused.ok).toBe(false)

  // The page cannot capture the screen or the camera by itself; only the hidden recorder may.
  const media = await page.evaluate(async () => {
    const attempt = async (fn) => {
      try {
        const stream = await fn()
        stream.getTracks().forEach((t) => t.stop())
        return 'allowed'
      } catch (error) {
        return error.name
      }
    }
    return {
      screen: await attempt(() => navigator.mediaDevices.getDisplayMedia({ video: true })),
      camera: await attempt(() => navigator.mediaDevices.getUserMedia({ video: true }))
    }
  })
  expect(media.screen).not.toBe('allowed')
  expect(media.camera).not.toBe('allowed')
  // Recording requests are validated in the main process.
  const badStart = await page.evaluate(() => window.phcapture.recording.start({ source: { kind: 'tab', id: 'x' }, preset: 'balanced', systemAudio: false }))
  expect(badStart.ok).toBe(false)

  const webPreferences = await app.evaluate(({ BrowserWindow }) => {
    const prefs = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences()
    return { contextIsolation: prefs.contextIsolation, nodeIntegration: prefs.nodeIntegration, sandbox: prefs.sandbox }
  })
  expect(webPreferences).toEqual({ contextIsolation: true, nodeIntegration: false, sandbox: true })
  await app.close()
})

test('remembers the theme and window size across restarts', async () => {
  let { app, page } = await launch()
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByText('Light', { exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(990, 660))
  await app.close()

  const saved = JSON.parse(await readFile(join(userData, 'settings.json'), 'utf8'))
  expect(saved).toMatchObject({ version: 2, theme: 'light' })

  ;({ app, page } = await launch())
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  const size = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize())
  expect(size).toEqual([990, 660])
  await app.close()
})
