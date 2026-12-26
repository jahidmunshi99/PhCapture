import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { startWithMainWindow } from './profile.js'

const require = createRequire(import.meta.url)
const electronPath = require('electron')
const appDir = join(import.meta.dirname, '../..')

let userData
let videosDir
let saveDir

async function launch() {
  await startWithMainWindow(userData)
  const args = [appDir]
  if (process.platform === 'linux') args.push('--no-sandbox')
  const app = await electron.launch({
    executablePath: electronPath,
    args,
    env: { ...process.env, PHCAPTURE_USER_DATA: userData, ELECTRON_RENDERER_URL: '' }
  })
  // Keep test files out of the real Videos folder.
  await app.evaluate(({ app: electronApp }, dir) => electronApp.setPath('videos', dir), videosDir)
  const page = await app.firstWindow()
  await page.getByRole('heading', { name: 'Home' }).waitFor()
  return { app, page }
}

// Size and one pixel of an image file, read with Electron's own decoder.
function inspectImage(app, path, x, y) {
  return app.evaluate(
    ({ nativeImage }, { path: file, x: px, y: py }) => {
      const image = nativeImage.createFromPath(file)
      const { width, height } = image.getSize()
      const bitmap = image.toBitmap() // BGRA
      const i = (py * width + px) * 4
      return { width, height, rgb: [bitmap[i + 2], bitmap[i + 1], bitmap[i]] }
    },
    { path, x, y }
  )
}

async function dragOnCanvas(page, from, to) {
  const box = await page.getByLabel('Screenshot being edited').boundingBox()
  await page.mouse.move(box.x + box.width * from[0], box.y + box.height * from[1])
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], { steps: 8 })
  await page.mouse.up()
}

test.beforeEach(async () => {
  userData = await mkdtemp(join(tmpdir(), 'phcapture-e2e-'))
  videosDir = await mkdtemp(join(tmpdir(), 'phcapture-videos-'))
  saveDir = join(videosDir, 'PhCapture') // the default save folder inside Videos
})

test.afterEach(async () => {
  for (const dir of [userData, videosDir]) await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(() => {})
})

test('full-screen capture, annotate, crop, undo, copy and save', async () => {
  const { app, page } = await launch()
  const display = await app.evaluate(({ screen }) => {
    const d = screen.getPrimaryDisplay()
    return { width: Math.round(d.bounds.width * d.scaleFactor), height: Math.round(d.bounds.height * d.scaleFactor), count: screen.getAllDisplays().length }
  })
  test.skip(display.count > 1, 'Needs a single display so no picker appears.')

  await page.getByRole('button', { name: 'Full screen' }).click()
  await expect(page.getByText(`${display.width} × ${display.height} px`)).toBeVisible({ timeout: 15_000 })

  // Draw a red rectangle (the default colour), then undo and redo it.
  await page.getByRole('button', { name: 'Rectangle' }).click()
  await dragOnCanvas(page, [0.2, 0.2], [0.5, 0.5])
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled()
  await page.getByRole('button', { name: 'Redo' }).click()

  // Copy puts the full image on the clipboard.
  await page.getByRole('button', { name: 'Copy' }).click()
  await expect(page.getByText('Copied to the clipboard.')).toBeVisible()
  const clip = await app.evaluate(async ({ clipboard, nativeImage }) => {
    const [item] = await clipboard.read()
    const blob = await item.getType('image/png')
    return nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer())).getSize()
  })
  expect(clip).toEqual({ width: display.width, height: display.height })

  // Save the full image and check the rectangle's top-left corner is red.
  await page.getByRole('button', { name: /Save PNG/ }).click()
  await expect(page.getByText(/Saved Screenshot/)).toBeVisible()
  let files = await readdir(saveDir)
  expect(files).toHaveLength(1)
  const corner = { x: Math.round(display.width * 0.2), y: Math.round(display.height * 0.2) }
  const saved = await inspectImage(app, join(saveDir, files[0]), corner.x + 1, corner.y + 1)
  expect([saved.width, saved.height]).toEqual([display.width, display.height])
  // macOS colour management shifts exact values, so check the pixel is clearly red.
  const [r, g, b] = saved.rgb
  expect(r).toBeGreaterThan(150)
  expect(r - Math.max(g, b)).toBeGreaterThan(80)

  // Crop to the left half and save again; the file is the cropped size.
  await page.getByRole('button', { name: 'Crop' }).click()
  await dragOnCanvas(page, [0, 0], [0.5, 1])
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: /Save PNG/ }).click()
  // The name may be numbered "(2)" or carry a later timestamp. Wait for the
  // "Saved" status that names the new file, so the write has finished.
  const firstFile = files[0]
  await expect.poll(async () => (await readdir(saveDir)).length).toBe(2)
  const secondFile = (await readdir(saveDir)).find((f) => f !== firstFile)
  await expect(page.getByRole('status')).toContainText(secondFile)
  const cropped = await inspectImage(app, join(saveDir, secondFile), 0, 0)
  expect(Math.abs(cropped.width - display.width / 2)).toBeLessThanOrEqual(2)
  expect(cropped.height).toBe(display.height)

  // Back home, the saved files are listed under Recent.
  await page.getByRole('button', { name: 'Home' }).click()
  await expect(page.getByText(firstFile)).toBeVisible()
  await expect(page.getByText(secondFile)).toBeVisible()
  await app.close()
})

test('region capture with the overlay', async () => {
  const { app, page } = await launch()
  const scale = await app.evaluate(({ screen }) => screen.getPrimaryDisplay().scaleFactor)

  const overlayPromise = app.waitForEvent('window', (win) => win.url().includes('overlay.html'))
  await page.getByRole('button', { name: 'Region' }).click()
  const overlay = await overlayPromise
  await overlay.getByRole('application').waitFor()
  await overlay.waitForTimeout(300)

  await overlay.mouse.move(100, 100)
  await overlay.mouse.down()
  await overlay.mouse.move(400, 300, { steps: 6 })
  await overlay.mouse.up()
  await expect(overlay.getByText(`${Math.round(300 * scale)} × ${Math.round(200 * scale)}`)).toBeVisible()
  // The overlay closes on key down, so the key-up half of press() may find it gone.
  await overlay.keyboard.press('Enter').catch(() => {})

  await expect(page.getByText(`${Math.round(300 * scale)} × ${Math.round(200 * scale)} px`)).toBeVisible({ timeout: 10_000 })
  expect(app.windows().some((w) => w.url().includes('overlay.html'))).toBe(false)

  // Escape cancels and returns to Home.
  await page.getByRole('button', { name: 'Home' }).click()
  const second = app.waitForEvent('window', (win) => win.url().includes('overlay.html'))
  await page.getByRole('button', { name: 'Region' }).click()
  const overlay2 = await second
  await overlay2.getByRole('application').waitFor()
  await overlay2.keyboard.press('Escape').catch(() => {})
  await expect(page.getByRole('heading', { name: 'Home' })).toBeVisible()
  await app.close()
})
