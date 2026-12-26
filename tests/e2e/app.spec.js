import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { startWithMainWindow } from './profile.js'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const appDir = join(import.meta.dirname, '../..')

let userData

async function launch() {
  await startWithMainWindow(userData)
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
  expect(exposed).toEqual({ require: 'undefined', process: 'undefined', api: ['app', 'camera', 'capture', 'diagnostics', 'files', 'permissions', 'recent', 'recording', 'screenshot', 'settings', 'shortcuts', 'toolbar', 'updates'] })

  // The asset scheme serves the camera-effect files and nothing else.
  const assets = await page.evaluate(async () => {
    const status = async (url) => {
      try {
        return (await fetch(url)).status
      } catch {
        return 'blocked'
      }
    }
    return {
      model: await status('phcapture-asset://segmentation/selfie_segmenter.tflite'),
      escape: await status('phcapture-asset://segmentation/../package.json'),
      other: await status('phcapture-asset://settings/settings.json')
    }
  })
  expect(assets).toEqual({ model: 200, escape: 404, other: 404 })

  // The main process refuses fields the page may not set.
  const refused = await page.evaluate(() => window.phcapture.settings.update({ saveFolder: '/tmp/evil' }))
  expect(refused.ok).toBe(false)

  // The page cannot capture the screen by itself (only the hidden recorder may),
  // and permissions other than microphone/camera are refused.
  const media = await page.evaluate(async () => {
    let screen
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      stream.getTracks().forEach((t) => t.stop())
      screen = 'allowed'
    } catch (error) {
      screen = error.name
    }
    const notifications = await Notification.requestPermission()
    return { screen, notifications }
  })
  expect(media.screen).not.toBe('allowed')
  expect(media.notifications).not.toBe('granted')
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
  expect(saved).toMatchObject({ version: 8, theme: 'light' })

  ;({ app, page } = await launch())
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  const size = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getSize())
  expect(size).toEqual([990, 660])
  await app.close()
})

test('pages scroll inside the main area, never the whole window', async () => {
  const { app, page } = await launch()
  // A short window used to make hidden inputs on Capture push the document taller than the window.
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 640))
  for (const name of ['Home', 'Capture', 'Recordings', 'Settings']) {
    await page.getByRole('navigation').getByRole('button', { name }).first().click()
    await page.getByRole('heading', { name, level: 1 }).waitFor()
    const sizes = await page.evaluate(() => ({ document: document.documentElement.scrollHeight, window: window.innerHeight }))
    expect(sizes.document, `${name} page`).toBeLessThanOrEqual(sizes.window)
    // The main area may scroll only as far as the page content plus its bottom padding (32 px).
    const extra = await page.evaluate(() => {
      const main = document.querySelector('main')
      const content = main.firstElementChild.getBoundingClientRect()
      const contentBottom = content.bottom - main.getBoundingClientRect().top + main.scrollTop
      return { extra: main.scrollHeight - Math.max(contentBottom, main.clientHeight - 32), overscroll: getComputedStyle(main).overscrollBehaviorY }
    })
    expect(extra.extra, `${name} page space under the content`).toBeLessThanOrEqual(33)
    expect(extra.overscroll, `${name} page bounce`).toBe('none')
  }
  await app.close()
})
