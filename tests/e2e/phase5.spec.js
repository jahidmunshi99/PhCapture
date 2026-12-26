import { test, expect, _electron as electron } from '@playwright/test'
import { createServer } from 'node:http'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { startWithMainWindow } from './profile.js'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const appDir = join(import.meta.dirname, '../..')

let userData

async function launch(env = {}) {
  await startWithMainWindow(userData)
  const args = [appDir]
  if (process.platform === 'linux') args.push('--no-sandbox')
  const app = await electron.launch({
    executablePath: electronPath,
    args,
    env: { ...process.env, PHCAPTURE_USER_DATA: userData, ELECTRON_RENDERER_URL: '', ...env }
  })
  const page = await app.firstWindow()
  await page.getByRole('heading', { name: 'Home' }).waitFor()
  return { app, page }
}

// A stand-in for the GitHub release feed, announcing version 9.9.9.
async function startFeed() {
  const yml = [
    'version: 9.9.9',
    'files:',
    '  - url: PhCapture-9.9.9.zip',
    '    sha512: AAAA',
    '    size: 1',
    'path: PhCapture-9.9.9.zip',
    'sha512: AAAA',
    "releaseDate: '2026-12-17T00:00:00.000Z'",
    'releaseNotes: <ul><li>Camera backgrounds</li></ul>'
  ].join('\n')
  const server = createServer((req, res) => {
    if (/latest(-mac|-linux)?\.yml/.test(req.url)) {
      res.writeHead(200, { 'Content-Type': 'text/yaml' })
      res.end(yml)
    } else {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { server, url: `http://127.0.0.1:${server.address().port}/` }
}

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'phcapture-p5-'))
})

test.afterEach(async () => {
  await rm(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
})

test('registers global shortcuts and changes one from Settings', async () => {
  // Shortcuts are system-wide, and other tests may run PhCapture at the same
  // time with the default keys, so this test uses keys of its own.
  const own = { recordToggle: 'Control+Alt+F5', pauseResume: 'Control+Alt+F6', screenshotRegion: 'Control+Alt+F7', screenshotFullScreen: 'Control+Alt+F8', pickColor: 'Control+Alt+F10' }
  await writeFile(join(userData, 'settings.json'), JSON.stringify({ version: 8, showToolbar: false, shortcuts: own }))
  const { app, page } = await launch()
  const registered = (accelerator) => app.evaluate(({ globalShortcut }, a) => globalShortcut.isRegistered(a), accelerator)
  await expect.poll(() => registered('Control+Alt+F5')).toBe(true)
  expect(await registered('Control+Alt+F7')).toBe(true)

  await page.getByRole('button', { name: /Settings/ }).click()
  const field = page.getByRole('button', { name: /^Shortcut for Start or stop recording/ })
  await field.click()
  // While a shortcut is being chosen, none are registered, so the keys reach the field.
  await expect.poll(() => registered('Control+Alt+F7')).toBe(false)
  await page.keyboard.press('Control+Alt+F9')
  await expect(field).toContainText('F9')
  await expect.poll(() => registered('Control+Alt+F9')).toBe(true)
  expect(await registered('Control+Alt+F5')).toBe(false)
  expect(await registered('Control+Alt+F7')).toBe(true)

  await page.getByRole('button', { name: 'Turn off the shortcut for Screenshot of a region' }).click()
  await expect.poll(() => registered('Control+Alt+F7')).toBe(false)
  await expect(page.getByRole('button', { name: /^Shortcut for Screenshot of a region/ })).toHaveText('Off')
  await app.close()
})

test('finds a new version from the release feed', async () => {
  const feed = await startFeed()
  try {
    const { app, page } = await launch({ PHCAPTURE_UPDATE_TEST_FEED: feed.url })
    await page.getByRole('button', { name: /Settings/ }).click()
    await expect(page.getByRole('switch', { name: 'Check for updates automatically' })).toBeChecked()
    await page.getByRole('button', { name: /Check now/ }).click()
    const notice = page.getByRole('region', { name: 'Update available' })
    await expect(notice.getByText(/PhCapture 9\.9\.9 is available/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Settings, update available' })).toBeVisible()
    const expected = process.platform === 'win32' ? /Download update/ : /Open download page/
    await expect(notice.getByRole('button', { name: expected })).toBeVisible()
    await notice.getByRole('button', { name: 'What’s new' }).click()
    await expect(page.getByText('• Camera backgrounds')).toBeVisible()
    await app.close()
  } finally {
    feed.server.close()
  }
})

test('development builds explain that updates need an installed copy', async () => {
  const { app, page } = await launch()
  await page.getByRole('button', { name: /Settings/ }).click()
  await expect(page.getByText(/Updates are checked in installed copies of PhCapture/)).toBeVisible()
  await expect(page.getByRole('button', { name: /Check now/ })).toBeDisabled()
  await app.close()
})

test('makes a diagnostic report without personal paths', async () => {
  const { app, page } = await launch()
  const home = await app.evaluate(({ app: electronApp }) => electronApp.getPath('home'))
  await page.getByRole('button', { name: /Settings/ }).click()
  await page.getByRole('button', { name: /Create report/ }).click()
  const report = page.getByLabel('Diagnostic report')
  await expect(report).toContainText('PhCapture diagnostic report')
  await expect(report).toContainText('[Capture]')
  const text = await report.textContent()
  expect(text).toContain(`version: ${await app.evaluate(({ app: electronApp }) => electronApp.getVersion())}`)
  expect(text).not.toContain(home)
  await page.getByRole('button', { name: /Copy/ }).click()
  await expect(page.getByText('Copied to the clipboard.')).toBeVisible()
  expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe(text)
  await app.close()
})
