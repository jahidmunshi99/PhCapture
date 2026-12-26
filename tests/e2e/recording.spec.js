import { test, expect, _electron as electron } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { startWithMainWindow } from './profile.js'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const appDir = join(import.meta.dirname, '../..')

// MP4 export needs FFmpeg. CI and developers point PHCAPTURE_FFMPEG at one;
// without it the app saves WebM, and these tests check that instead.
const ffmpeg = process.env.PHCAPTURE_FFMPEG && existsSync(process.env.PHCAPTURE_FFMPEG) ? process.env.PHCAPTURE_FFMPEG : null

let userData
let videosDir
let saveDir

async function launch({ fakeMedia = false, extraArgs = [] } = {}) {
  // Chromium's fake devices make the microphone testable on any machine. They
  // also replace the screen with a generated picture, so only the microphone
  // test uses them; the others record the real screen.
  await startWithMainWindow(userData)
  const args = [appDir]
  if (fakeMedia) args.push('--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream')
  if (process.platform === 'linux') args.push('--no-sandbox')
  args.push(...extraArgs)
  const env = { ...process.env, PHCAPTURE_USER_DATA: userData, ELECTRON_RENDERER_URL: '' }
  if (!ffmpeg) delete env.PHCAPTURE_FFMPEG
  const app = await electron.launch({ executablePath: electronPath, args, env })
  await app.evaluate(({ app: electronApp }, dir) => electronApp.setPath('videos', dir), videosDir)
  const page = await app.firstWindow()
  await page.getByRole('heading', { name: 'Home' }).waitFor()
  return { app, page }
}

// Reads duration, size and streams of a video file with FFmpeg.
function probe(file) {
  let text = ''
  try {
    execFileSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (error) {
    text = String(error.stderr)
  }
  const d = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(text)
  const v = /Video:\s*(\w+)[^\n]*?\s(\d{2,5})x(\d{2,5})/.exec(text)
  return {
    seconds: d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null,
    codec: v?.[1],
    width: v ? Number(v[2]) : null,
    height: v ? Number(v[3]) : null,
    audio: /Audio:\s*(\w+)/.exec(text)?.[1] ?? null
  }
}

// Record hides the main window for the whole recording. On Windows the
// renderer then never acknowledges Playwright's mouse input, so a normal
// click() waits forever. A DOM click presses the same button without that wait.
async function pressRecord(page) {
  const button = page.getByRole('button', { name: 'Record', exact: true })
  await expect(button).toBeEnabled()
  await button.dispatchEvent('click')
}

async function hudWindow(app) {
  const existing = app.windows().find((w) => w.url().includes('hud.html'))
  return existing ?? app.waitForEvent('window', (w) => w.url().includes('hud.html'))
}

// By default the recording bar waits until Start recording is pressed on it.
async function startFromBar(app) {
  const hud = await hudWindow(app)
  await hud.getByRole('button', { name: 'Start recording' }).click({ timeout: 30_000 })
  return hud
}

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'phcapture-rec-'))
  videosDir = await mkdtemp(join(tmpdir(), 'phcapture-rec-videos-'))
  saveDir = join(videosDir, 'PhCapture')
})

test.afterEach(async () => {
  for (const dir of [userData, videosDir]) await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
})

test('records the full screen, pauses, resumes and saves', async () => {
  test.setTimeout(120_000)
  const { app, page } = await launch()
  const display = await app.evaluate(({ screen }) => {
    const d = screen.getPrimaryDisplay()
    return { width: Math.round(d.bounds.width * d.scaleFactor), height: Math.round(d.bounds.height * d.scaleFactor), count: screen.getAllDisplays().length }
  })
  test.skip(display.count > 1, 'Needs a single display so no display choice appears.')

  await page.getByRole('button', { name: 'Set up…' }).click()
  await page.locator('label', { hasText: /^High quality$/ }).click()
  await expect(page.getByLabel('High quality')).toBeChecked()
  await pressRecord(page)

  // Nothing starts by itself: the bar is still waiting after longer than the longest countdown.
  const hud = await hudWindow(app)
  await expect(hud.getByText('Ready to record')).toBeVisible({ timeout: 20_000 })
  await hud.waitForTimeout(6000)
  await expect(hud.getByText('Ready to record')).toBeVisible()
  await hud.getByRole('button', { name: 'Start recording' }).click()
  await expect(hud.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 2_000 })
  // The main window hides while recording, and the HUD has no microphone button without a microphone.
  expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.getTitle() === 'PhCapture').isVisible())).toBe(false)
  await expect(hud.getByRole('button', { name: 'Mute microphone' })).toHaveCount(0)

  await hud.waitForTimeout(2000)
  await hud.getByRole('button', { name: 'Pause' }).click()
  await expect(hud.getByRole('status')).toHaveText('Paused')
  await hud.waitForTimeout(2000)
  await hud.getByRole('button', { name: 'Resume' }).click()
  await expect(hud.getByRole('button', { name: 'Pause' })).toBeVisible()
  await hud.waitForTimeout(2000)
  await hud.getByRole('button', { name: 'Stop and save' }).click()

  const dialog = page.getByRole('dialog', { name: 'Recording saved' })
  await expect(dialog).toBeVisible({ timeout: 60_000 })
  const files = await readdir(saveDir)
  expect(files).toHaveLength(1)
  expect(files[0]).toMatch(ffmpeg ? /^Recording .*\.mp4$/ : /^Recording .*\.webm$/)
  if (!ffmpeg) await expect(dialog.getByText(/Saved as WebM/)).toBeVisible()

  if (ffmpeg) {
    const info = probe(join(saveDir, files[0]))
    expect(info.codec).toBe('h264')
    expect(info.audio).toBeNull()
    // High quality keeps the native size (rounded to even numbers).
    expect(info.width).toBe(Math.floor(display.width / 2) * 2)
    expect(info.height).toBe(Math.floor(display.height / 2) * 2)
    // About 4 s recorded; the 2 s pause must not be in the file.
    expect(info.seconds).toBeGreaterThan(3)
    expect(info.seconds).toBeLessThan(5.6)
  }

  // The session folder is cleaned up once the file is saved.
  expect(await readdir(join(userData, 'recording-sessions'))).toHaveLength(0)

  await dialog.getByRole('button', { name: 'Close' }).click()
  await page.getByRole('button', { name: 'Recordings' }).click()
  await expect(page.getByRole('list', { name: 'Recordings' }).getByText(files[0])).toBeVisible()

  if (ffmpeg) {
    // Library: rename, export a 480p MP4 and a GIF next to it, then bin the original.
    await page.getByRole('button', { name: `Rename ${files[0]}` }).click()
    await page.getByRole('textbox', { name: 'New name' }).fill('E2E clip')
    await page.getByRole('button', { name: 'Save name' }).click()
    await expect(page.getByText('E2E clip.mp4')).toBeVisible()
    for (const [preset, name] of [
      [/MP4 · 480p/, 'E2E clip (480p).mp4'],
      [/Animated GIF/, 'E2E clip (GIF).gif']
    ]) {
      await page.getByRole('button', { name: 'Export E2E clip.mp4' }).click()
      await page.getByRole('dialog', { name: 'Export E2E clip.mp4' }).getByRole('button', { name: preset }).click()
      await expect(page.getByText(`✓ Exported “${name}”.`)).toBeVisible({ timeout: 60_000 })
    }
    expect((await readdir(saveDir)).sort()).toEqual(['E2E clip (480p).mp4', 'E2E clip (GIF).gif', 'E2E clip.mp4'])
    const small = probe(join(saveDir, 'E2E clip (480p).mp4'))
    expect(small.codec).toBe('h264')
    expect(small.height).toBe(Math.min(480, Math.floor(display.height / 2) * 2))
    expect(probe(join(saveDir, 'E2E clip (GIF).gif')).codec).toBe('gif')

    await page.getByRole('button', { name: 'Move E2E clip (GIF).gif to the bin' }).click()
    await expect(page.getByRole('list', { name: 'Recordings' }).getByText('E2E clip (GIF).gif')).toHaveCount(0)
    expect((await readdir(saveDir)).sort()).toEqual(['E2E clip (480p).mp4', 'E2E clip.mp4'])
  }
  await app.close()
})

test('records the microphone and can mute it (Chromium fake devices)', async () => {
  test.setTimeout(120_000)
  const { app, page } = await launch({ fakeMedia: true })
  test.skip((await app.evaluate(({ screen }) => screen.getAllDisplays().length)) > 1, 'Needs a single display.')

  await page.getByRole('button', { name: 'Set up…' }).click()
  await page.getByRole('switch', { name: 'Record microphone' }).click()
  await expect(page.getByRole('meter', { name: 'Microphone level' })).toBeVisible()
  // This one starts by itself after 3 seconds, without a click on the bar.
  await page.locator('label', { hasText: /^After 3 s$/ }).click()
  await expect(page.getByLabel('After 3 s')).toBeChecked()
  await pressRecord(page)

  const hud = await hudWindow(app)
  await expect(hud.getByRole('timer')).toContainText('Starting in', { timeout: 20_000 })
  await expect(hud.getByRole('button', { name: 'Mute microphone' })).toBeVisible({ timeout: 20_000 })
  await hud.waitForTimeout(1500)
  await hud.getByRole('button', { name: 'Mute microphone' }).click()
  await expect(hud.getByRole('button', { name: 'Unmute microphone' })).toBeVisible()
  await hud.waitForTimeout(1500)
  await hud.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })

  const [file] = await readdir(saveDir)
  if (ffmpeg) {
    const info = probe(join(saveDir, file))
    expect(info.audio).toBe('aac')
    expect(info.seconds).toBeGreaterThan(2)
  }
  await app.close()
})

test('cancels from the waiting bar, and quitting while it waits closes the app', async () => {
  test.setTimeout(90_000)
  const { app, page } = await launch()
  test.skip((await app.evaluate(({ screen }) => screen.getAllDisplays().length)) > 1, 'Needs a single display.')

  await pressRecord(page)
  const hud = await hudWindow(app)
  const closed = hud.waitForEvent('close')
  // The bar closes during the click, so do not wait for the click to be acknowledged.
  await hud.getByRole('button', { name: 'Cancel' }).dispatchEvent('click').catch(() => {})
  await closed
  await expect(page.getByRole('button', { name: 'Record', exact: true })).toBeEnabled()
  expect(existsSync(saveDir) ? await readdir(saveDir) : []).toHaveLength(0)
  expect(await readdir(join(userData, 'recording-sessions'))).toHaveLength(0)

  await pressRecord(page)
  await expect((await hudWindow(app)).getByText('Ready to record')).toBeVisible({ timeout: 20_000 })
  const exited = app.waitForEvent('close')
  await app.evaluate(({ app: electronApp }) => electronApp.quit()).catch(() => {})
  await exited
})

test('records a region at the selected size', async () => {
  test.setTimeout(120_000)
  test.skip(!ffmpeg, 'Checking the output size needs FFmpeg (set PHCAPTURE_FFMPEG).')
  const { app, page } = await launch()
  const scale = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().scaleFactor)

  await page.getByRole('button', { name: 'Set up…' }).click()
  // The segments are visually hidden radio buttons inside their labels.
  await page.locator('label', { hasText: /^Region$/ }).click()
  await expect(page.getByLabel('Region')).toBeChecked()
  await page.locator('label', { hasText: /^High quality$/ }).click()
  await expect(page.getByLabel('High quality')).toBeChecked()
  const overlayPromise = app.waitForEvent('window', (w) => w.url().includes('overlay.html'))
  await pressRecord(page)
  const overlay = await overlayPromise
  await overlay.getByRole('application').waitFor()
  await overlay.waitForTimeout(300)
  await overlay.mouse.move(100, 100)
  await overlay.mouse.down()
  await overlay.mouse.move(501, 341, { steps: 6 })
  await overlay.mouse.up()
  await overlay.keyboard.press('Enter').catch(() => {})

  const hud = await startFromBar(app)
  await expect(hud.getByRole('button', { name: 'Pause' })).toBeVisible({ timeout: 20_000 })
  await hud.waitForTimeout(2000)
  await hud.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })

  const [file] = await readdir(saveDir)
  const info = probe(join(saveDir, file))
  // 401 x 241 points, rounded down to even pixels for H.264.
  expect(Math.abs(info.width - Math.floor((401 * scale) / 2) * 2)).toBeLessThanOrEqual(2)
  expect(Math.abs(info.height - Math.floor((241 * scale) / 2) * 2)).toBeLessThanOrEqual(2)
  expect(info.audio).toBeNull()
  await app.close()
})

test('offers an interrupted recording for recovery and saves it', async () => {
  test.skip(!ffmpeg, 'Making a sample WebM needs FFmpeg (set PHCAPTURE_FFMPEG).')
  // A session folder as a crash would leave it: metadata plus a partial WebM.
  const id = '0f0e0d0c-0b0a-4908-8706-050403020100'
  const dir = join(userData, 'recording-sessions', id)
  await mkdir(dir, { recursive: true })
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=30:duration=2', '-c:v', 'libvpx', '-b:v', '500k', join(dir, 'capture.webm')])
  await writeFile(join(dir, 'session.json'), JSON.stringify({ id, state: 'recording', startedAt: '2026-12-16T09:00:00.000Z', source: { kind: 'display', label: 'Display 1' }, preset: 'balanced' }))

  const { app, page } = await launch()
  await page.getByRole('button', { name: 'Recordings' }).click()
  await expect(page.getByText('Interrupted recordings')).toBeVisible()
  await page.getByRole('button', { name: 'Recover' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' }).getByText('Recording recovered')).toBeVisible({ timeout: 30_000 })
  const [file] = await readdir(saveDir)
  const info = probe(join(saveDir, file))
  expect(info.codec).toBe('h264')
  expect(info.width).toBe(320)
  expect(info.seconds).toBeGreaterThan(1.5)
  expect(existsSync(dir)).toBe(false)
  await app.close()
})

// One RGB pixel from a frame of a video file, read with FFmpeg.
function pixelAt(file, seconds, x, y, width, height) {
  const raw = execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-ss', String(seconds), '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {
    maxBuffer: width * height * 3 + 1024
  })
  const i = (Math.round(y) * width + Math.round(x)) * 3
  return [raw[i], raw[i + 1], raw[i + 2]]
}

test('composites the circular webcam into the recording (Chromium fake devices)', async () => {
  test.setTimeout(120_000)
  test.skip(!ffmpeg, 'Reading frames needs FFmpeg (set PHCAPTURE_FFMPEG).')
  const { webcamRect } = await import('../../src/shared/webcam.js')
  const { app, page } = await launch({ fakeMedia: true })
  test.skip((await app.evaluate(({ screen }) => screen.getAllDisplays().length)) > 1, 'Needs a single display.')

  await page.getByRole('button', { name: 'Set up…' }).click()
  await page.getByRole('switch', { name: 'Show webcam in recording' }).click()
  await expect(page.getByRole('combobox', { name: 'Camera' })).toBeVisible()
  await page.getByRole('button', { name: 'Top left' }).click()
  // Red, because Chromium's fake screen and camera are both green.
  await page.getByRole('button', { name: 'Red' }).click()
  await expect(page.getByRole('button', { name: 'Red' })).toHaveAttribute('aria-pressed', 'true')
  await pressRecord(page)

  const hud = await startFromBar(app)
  await expect(hud.getByRole('button', { name: 'Hide webcam' })).toBeVisible({ timeout: 20_000 })
  await hud.waitForTimeout(2500)
  await hud.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })

  const [file] = await readdir(saveDir)
  const info = probe(join(saveDir, file))
  const rect = webcamRect({ anchor: 'top-left', size: 0.24 }, info.width, info.height)
  const border = Math.max(2, Math.round(rect.size * 0.025))
  const isRed = ([r, g, b]) => r > 170 && r - Math.max(g, b) > 80
  const at = (x, y) => pixelAt(join(saveDir, file), 1.5, x, y, info.width, info.height)
  const cx = rect.x + rect.size / 2
  // A red ring: red at the top of the circle, camera picture just inside it...
  expect(isRed(at(cx, rect.y + border / 2))).toBe(true)
  expect(isRed(at(cx, rect.y + border * 4))).toBe(false)
  // ...and the corners of the square outside the circle are untouched (a true circular mask).
  expect(isRed(at(rect.x + 2, rect.y + 2))).toBe(false)
  expect(isRed(at(rect.x + rect.size - 3, rect.y + rect.size - 3))).toBe(false)
  await app.close()
})

test('shows the camera on the screen while recording, and the setting turns it off', async () => {
  test.setTimeout(120_000)
  const { previewRect } = await import('../../src/shared/webcam.js')
  const { app, page } = await launch({ fakeMedia: true })
  const display = await app.evaluate(({ screen }) => ({ bounds: screen.getPrimaryDisplay().bounds, count: screen.getAllDisplays().length }))
  test.skip(display.count > 1, 'Needs a single display.')

  await page.getByRole('button', { name: 'Set up…' }).click()
  await page.getByRole('switch', { name: 'Show webcam in recording' }).click()
  await expect(page.getByRole('switch', { name: 'Show my camera on the screen while recording' })).toBeChecked()
  const previewPromise = app.waitForEvent('window', (w) => w.url().includes('camera.html'))
  await pressRecord(page)
  const preview = await previewPromise
  const hud = await startFromBar(app)
  await expect(hud.getByRole('button', { name: 'Hide webcam' })).toBeVisible({ timeout: 20_000 })

  // The camera plays in the preview, which sits where the webcam is in the recording and never takes the mouse.
  // Transparency (0 to 255) in the middle, at the top edge of the circle and in the four corners outside it.
  const alpha = () =>
    preview.evaluate(() => {
      const canvas = document.getElementById('camera')
      const at = (x, y) => canvas.getContext('2d').getImageData(Math.floor(x * (canvas.width - 1)), Math.floor(y * (canvas.height - 1)), 1, 1).data[3]
      return { middle: at(0.5, 0.5), top: at(0.5, 0.01), corners: [at(0, 0), at(1, 0), at(0, 1), at(1, 1), at(0.1, 0.1), at(0.9, 0.9)] }
    })
  await expect.poll(alpha, { timeout: 15_000 }).toEqual({ middle: 255, top: 255, corners: [0, 0, 0, 0, 0, 0] })
  // The picture moves: the fake camera changes all the time.
  const picture = () => preview.evaluate(() => document.getElementById('camera').toDataURL())
  const first = await picture()
  await expect.poll(async () => (await picture()) === first).toBe(false)
  // No <video> in the page: Windows can show one without its rounded corners.
  expect(await preview.evaluate(() => document.querySelectorAll('video').length)).toBe(0)
  const expected = previewRect({ anchor: 'bottom-right', size: 0.24 }, display.bounds)
  const win = await app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((b) => b.webContents.getURL().includes('camera.html'))
    return { bounds: w.getBounds(), visible: w.isVisible(), focusable: w.isFocusable(), onTop: w.isAlwaysOnTop() }
  })
  expect(win).toMatchObject({ visible: true, focusable: false, onTop: true })
  expect(win.bounds).toEqual({ x: expected.x, y: expected.y, width: expected.size, height: expected.size })
  // The window as the system gets it has nothing outside the circle either.
  const corners = await app.evaluate(async ({ BrowserWindow }) => {
    const image = await BrowserWindow.getAllWindows().find((b) => b.webContents.getURL().includes('camera.html')).webContents.capturePage()
    const { width, height } = image.getSize()
    const pixels = image.toBitmap()
    const at = (x, y) => pixels[(Math.floor(y * (height - 1)) * width + Math.floor(x * (width - 1))) * 4 + 3]
    return { middle: at(0.5, 0.5), corners: [at(0, 0), at(1, 0), at(0, 1), at(1, 1)] }
  })
  expect(corners).toEqual({ middle: 255, corners: [0, 0, 0, 0] })

  // Hiding the webcam from the HUD hides the preview too.
  await hud.getByRole('button', { name: 'Hide webcam' }).click()
  await expect(hud.getByRole('button', { name: 'Show webcam' })).toBeVisible()
  const hidden = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((b) => b.webContents.getURL().includes('camera.html'))?.isVisible())
  await expect.poll(hidden).toBe(false)
  await hud.getByRole('button', { name: 'Show webcam' }).click()
  await expect.poll(hidden).toBe(true)

  await hud.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })
  expect(app.windows().some((w) => w.url().includes('camera.html'))).toBe(false)

  // With the setting off, no preview opens.
  await page.getByRole('dialog', { name: 'Recording saved' }).getByRole('button', { name: 'Close' }).click()
  await page.getByRole('navigation').getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('switch', { name: 'Show my camera while recording' }).click()
  await expect(page.getByRole('switch', { name: 'Show my camera while recording' })).not.toBeChecked()
  await page.getByRole('navigation').getByRole('button', { name: 'Home', exact: true }).click()
  await pressRecord(page)
  const hud2 = await startFromBar(app)
  await expect(hud2.getByRole('button', { name: 'Hide webcam' })).toBeVisible({ timeout: 20_000 })
  await hud2.waitForTimeout(1000)
  expect(app.windows().some((w) => w.url().includes('camera.html'))).toBe(false)
  await hud2.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })
  await app.close()
})

test('draws on the screen while recording and the drawing is in the video', async () => {
  test.setTimeout(120_000)
  test.skip(!ffmpeg, 'Reading frames needs FFmpeg (set PHCAPTURE_FFMPEG).')
  const { app, page } = await launch()
  const display = await app.evaluate(({ screen }) => {
    const d = screen.getPrimaryDisplay()
    return { scale: d.scaleFactor, count: screen.getAllDisplays().length }
  })
  test.skip(display.count > 1, 'Needs a single display.')

  await page.getByRole('button', { name: 'Set up…' }).click()
  await page.locator('label', { hasText: /^High quality$/ }).click()
  await expect(page.getByLabel('High quality')).toBeChecked()
  await pressRecord(page)
  const hud = await startFromBar(app)
  await expect(hud.getByRole('button', { name: 'Draw on screen' })).toBeVisible({ timeout: 20_000 })

  const overlayPromise = app.waitForEvent('window', (w) => w.url().includes('annotate.html'))
  await hud.getByRole('button', { name: 'Draw on screen' }).click()
  const overlay = await overlayPromise
  await expect(overlay.getByRole('toolbar', { name: 'Drawing tools' })).toBeVisible()
  await overlay.getByRole('button', { name: /^Rectangle/ }).click()
  await overlay.mouse.move(300, 300)
  await overlay.mouse.down()
  await overlay.mouse.move(600, 500, { steps: 6 })
  await overlay.mouse.up()
  await overlay.getByRole('button', { name: 'Done' }).click()
  await expect(hud.getByRole('button', { name: 'Draw on screen' })).toHaveAttribute('aria-pressed', 'false')
  await hud.waitForTimeout(1500)
  await hud.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })
  expect(app.windows().some((w) => w.url().includes('annotate.html'))).toBe(false)

  const [file] = await readdir(saveDir)
  const info = probe(join(saveDir, file))
  const seconds = Math.max(0.5, info.seconds - 0.5)
  // The left edge of the red rectangle (4 points wide), in video pixels.
  const red = pixelAt(join(saveDir, file), seconds, 300 * display.scale, 400 * display.scale, info.width, info.height)
  expect(red[0]).toBeGreaterThan(170)
  expect(red[0] - Math.max(red[1], red[2])).toBeGreaterThan(80)
  await app.close()
})

test('replaces the camera background in the recording (on-device model)', async () => {
  test.setTimeout(150_000)
  test.skip(!ffmpeg, 'Reading frames needs FFmpeg (set PHCAPTURE_FFMPEG).')
  const { webcamRect } = await import('../../src/shared/webcam.js')
  // CI machines have no graphics card; the model's WebGL then needs Chromium's software renderer.
  const { app, page } = await launch({ fakeMedia: true, extraArgs: ['--enable-unsafe-swiftshader'] })
  test.skip((await app.evaluate(({ screen }) => screen.getAllDisplays().length)) > 1, 'Needs a single display.')

  await page.getByRole('button', { name: 'Set up…' }).click()
  await page.getByRole('switch', { name: 'Show webcam in recording' }).click()
  await expect(page.getByRole('combobox', { name: 'Camera' })).toBeVisible()
  await page.getByRole('button', { name: 'Top left' }).click()
  await page.getByRole('switch', { name: 'Webcam border' }).click()
  // Chromium's fake camera shows no person, so the whole circle becomes the background.
  await page.getByRole('button', { name: 'Sunset' }).click()
  await expect(page.getByRole('button', { name: 'Sunset' })).toHaveAttribute('aria-pressed', 'true')
  await pressRecord(page)

  const hud = await startFromBar(app)
  await expect(hud.getByRole('button', { name: 'Hide webcam' })).toBeVisible({ timeout: 30_000 })
  await hud.waitForTimeout(3000)
  await hud.getByRole('button', { name: 'Stop and save' }).click()
  await expect(page.getByRole('dialog', { name: 'Recording saved' })).toBeVisible({ timeout: 60_000 })
  // The effect started: no warning about it.
  await expect(page.getByText(/background effect/)).toHaveCount(0)

  const [file] = await readdir(saveDir)
  const info = probe(join(saveDir, file))
  const rect = webcamRect({ anchor: 'top-left', size: 0.24 }, info.width, info.height)
  const [r, g, b] = pixelAt(join(saveDir, file), 2, rect.x + rect.size / 2, rect.y + rect.size * 0.3, info.width, info.height)
  // Sunset is orange; the fake camera is green.
  expect(r).toBeGreaterThan(200)
  expect(g).toBeLessThan(200)
  expect(b).toBeLessThan(120)
  await app.close()
})
