import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'

// The always-on-top capture bar and the color picker.

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const appDir = join(import.meta.dirname, '../..')
const NO_SHORTCUTS = { recordToggle: '', pauseResume: '', screenshotRegion: '', screenshotFullScreen: '', pickColor: '' }

let userData

async function launch(settings = {}, waitFor = settings.showToolbar === false ? 'index' : 'toolbar') {
  await writeFile(join(userData, 'settings.json'), JSON.stringify({ version: 8, shortcuts: NO_SHORTCUTS, ...settings }))
  return start(waitFor)
}

async function start(waitFor = 'index') {
  const args = [appDir]
  if (process.platform === 'linux') args.push('--no-sandbox')
  const app = await electron.launch({
    executablePath: electronPath,
    args,
    env: { ...process.env, PHCAPTURE_USER_DATA: userData, ELECTRON_RENDERER_URL: '' }
  })
  const page = await windowOf(app, waitFor)
  if (waitFor === 'index') await page.getByRole('heading', { name: 'Home' }).waitFor()
  return { app, page }
}

const findWindow = (app, name) => app.windows().find((w) => !w.isClosed() && w.url().includes(`/${name}.html`))
async function windowOf(app, name) {
  await expect.poll(() => Boolean(findWindow(app, name)), { timeout: 15_000 }).toBe(true)
  return findWindow(app, name)
}

// How the system sees one of our windows, or null when it is not open.
const nativeState = (app, name) =>
  app.evaluate(({ BrowserWindow }, part) => {
    const win = BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes(part))
    return win ? { visible: win.isVisible(), onTop: win.isAlwaysOnTop(), bounds: win.getBounds() } : null
  }, `/${name}.html`)
const visible = async (app, name) => Boolean((await nativeState(app, name))?.visible)
const run = (bar, name) => bar.getByRole('button', { name }).click()

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'phcapture-bar-'))
})

test.afterEach(async () => {
  await rm(userData, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
})

test('PhCapture starts with only the bar; its Settings button opens Home', async () => {
  // No settings file: a new user.
  const { app, page: bar } = await start('toolbar')
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  expect((await nativeState(app, 'toolbar')).onTop).toBe(true)
  await bar.waitForTimeout(1500)
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1)
  // The bar gets its own small API and nothing else.
  expect(await bar.evaluate(() => [typeof window.phcapture, Object.keys(window.phcaptureToolbar).sort()])).toEqual(['undefined', ['getState', 'onSettings', 'run']])
  // Every button fits inside the bar.
  const overflow = await bar.evaluate(() => {
    const last = [...document.querySelectorAll('button')].at(-1).getBoundingClientRect()
    return last.right - window.innerWidth
  })
  expect(overflow).toBeLessThanOrEqual(0)

  await run(bar, 'Settings and home')
  const page = await windowOf(app, 'index')
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
  await expect.poll(() => visible(app, 'index')).toBe(true)
  // From another page it goes back to Home, in the same window. The bar stays.
  await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click()
  await expect(page.getByRole('switch', { name: 'Start with only the capture bar' })).toBeChecked()
  await run(bar, 'Settings and home')
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
  expect(await visible(app, 'toolbar')).toBe(true)
  await app.close()
})

test('the bar keeps its place, and closing it does not change how PhCapture starts', async () => {
  let { app, page: bar } = await launch()
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('/toolbar.html')).setPosition(120, 140))
  await app.close()

  ;({ app, page: bar } = await start('toolbar'))
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  const { bounds } = await nativeState(app, 'toolbar')
  expect([bounds.x, bounds.y]).toEqual([120, 140])

  // With the main window open, the close button closes only the bar. Home brings it back.
  await run(bar, 'Settings and home')
  const page = await windowOf(app, 'index')
  await expect(page.getByRole('button', { name: 'Hide capture bar' })).toBeVisible()
  await run(bar, 'Close').catch(() => {})
  await expect.poll(() => nativeState(app, 'toolbar')).toBeNull()
  await page.getByRole('button', { name: 'Show capture bar' }).click()
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)

  // With nothing else open, it closes PhCapture (macOS keeps apps in the Dock).
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.webContents.getURL().includes('/index.html')).close())
  await expect.poll(() => nativeState(app, 'index')).toBeNull()
  bar = await windowOf(app, 'toolbar')
  if (process.platform === 'darwin') {
    await run(bar, 'Close').catch(() => {})
    await expect.poll(() => nativeState(app, 'toolbar')).toBeNull()
    // Clicking the Dock icon brings back the bar, not the main window.
    await app.evaluate(({ app: electronApp }) => electronApp.emit('activate'))
    await expect.poll(() => visible(app, 'toolbar')).toBe(true)
    expect(await nativeState(app, 'index')).toBeNull()
    await app.close()
  } else {
    const exited = app.waitForEvent('close')
    await run(bar, 'Close').catch(() => {})
    await exited
  }

  ;({ app } = await start('toolbar'))
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  await app.close()
})

test('with the bar turned off in Settings, PhCapture starts with the main window', async () => {
  let { app, page } = await launch({ showToolbar: false })
  await expect.poll(() => visible(app, 'index')).toBe(true)
  expect(findWindow(app, 'toolbar')).toBeUndefined()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click()
  const toggle = page.getByRole('switch', { name: 'Start with only the capture bar' })
  await toggle.click()
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  await toggle.click()
  await expect.poll(() => nativeState(app, 'toolbar')).toBeNull()
  await expect.poll(async () => JSON.parse(await readFile(join(userData, 'settings.json'), 'utf8')).showToolbar).toBe(false)
  await app.close()
})

test('screenshots from the bar work without the main window', async () => {
  const { app } = await launch({ showToolbar: true })
  const bar = await windowOf(app, 'toolbar')
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  expect(await nativeState(app, 'index')).toBeNull()

  await run(bar, 'Screenshot of the full screen')
  const editor = await windowOf(app, 'index')
  await expect(editor.getByRole('toolbar', { name: 'Editing tools' })).toBeVisible({ timeout: 15_000 })
  await expect.poll(() => visible(app, 'index')).toBe(true)
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)

  // A region right after it, while the first screenshot is still open. The bar is out of the way.
  await run(bar, 'Screenshot of a region')
  const overlay = await windowOf(app, 'overlay')
  await overlay.getByRole('application').waitFor()
  expect(await visible(app, 'toolbar')).toBe(false)
  await overlay.waitForTimeout(300)
  await overlay.mouse.move(100, 100)
  await overlay.mouse.down()
  await overlay.mouse.move(300, 200, { steps: 5 })
  await overlay.mouse.up()
  await overlay.keyboard.press('Enter').catch(() => {})
  await expect(editor.getByRole('heading', { name: 'Screenshot' })).toBeVisible({ timeout: 10_000 })
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  await app.close()
})

test('the bar starts a recording and makes room for the recording bar', async () => {
  const { app } = await launch({ showToolbar: true })
  const bar = await windowOf(app, 'toolbar')
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  await run(bar, 'Record the screen')
  const hud = await windowOf(app, 'hud')
  await expect(hud.getByRole('button', { name: 'Start recording' })).toBeVisible({ timeout: 20_000 })
  expect(await visible(app, 'toolbar')).toBe(false)
  await hud.getByRole('button', { name: 'Cancel' }).click().catch(() => {})
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  await app.close()
})

test('the color picker copies the exact color under the pointer', async () => {
  test.skip(process.platform === 'darwin', 'macOS uses the system color sampler; see the next test.')
  const { app } = await launch({ showToolbar: true })
  const bar = await windowOf(app, 'toolbar')
  // A window with two known colors, side by side.
  const area = await app.evaluate(async ({ BrowserWindow }) => {
    const win = new BrowserWindow({ x: 100, y: 200, width: 400, height: 300, frame: false, alwaysOnTop: true })
    await win.loadURL('data:text/html,<body style="margin:0;background:linear-gradient(90deg,%2333B6EF 50%,%23C81E5A 50%)">')
    return win.getBounds()
  })
  await bar.waitForTimeout(500)

  await run(bar, 'Pick a color and copy its code')
  const picker = await windowOf(app, 'picker')
  const left = { x: area.x + 100, y: area.y + 150 }
  const code = picker.getByRole('status')
  await expect(async () => {
    await picker.mouse.move(left.x, left.y)
    await picker.mouse.move(left.x + 1, left.y)
    await expect(code).toHaveText('#33B6EF', { timeout: 500 })
  }).toPass({ timeout: 15_000 })
  await picker.mouse.move(left.x + 200, left.y)
  await expect(code).toHaveText('#C81E5A')
  // Overlays close on the click, so its second half may find the window gone.
  await picker.mouse.click(left.x + 200, left.y).catch(() => {})
  await expect.poll(() => app.evaluate(({ clipboard }) => clipboard.readText())).toBe('#C81E5A')
  const notice = await windowOf(app, 'notice')
  await expect(notice.getByRole('status')).toHaveText('#C81E5A copied')
  await expect.poll(() => visible(app, 'toolbar')).toBe(true)
  // The message goes away by itself.
  await expect.poll(() => nativeState(app, 'notice')).toBeNull()

  // Escape leaves the clipboard alone.
  await run(bar, 'Pick a color and copy its code')
  const second = await windowOf(app, 'picker')
  await second.getByRole('application').waitFor()
  await second.keyboard.press('Escape').catch(() => {})
  await expect.poll(() => nativeState(app, 'picker')).toBeNull()
  expect(await app.evaluate(({ clipboard }) => clipboard.readText())).toBe('#C81E5A')
  await app.close()
})

test('macOS opens the system color sampler', async () => {
  test.skip(process.platform !== 'darwin', 'macOS only')
  const { app } = await launch({ showToolbar: true })
  const bar = await windowOf(app, 'toolbar')
  await run(bar, 'Pick a color and copy its code')
  await windowOf(app, 'notice')
  await bar.waitForTimeout(2000)
  // Still waiting for a click: it was neither refused nor replaced by our own overlay.
  expect(await nativeState(app, 'notice')).not.toBeNull()
  expect(await nativeState(app, 'picker')).toBeNull()
  await app.close()
})
