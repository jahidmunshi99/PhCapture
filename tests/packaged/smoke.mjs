/* global window */
// Starts an installed-style (packaged) PhCapture and checks what only a
// packaged build can show: the bundled FFmpeg, the camera-effect files in
// resources/, and the update configuration.
//
//   node tests/packaged/smoke.mjs <path-to-executable> <expected-h264-encoder>
import { _electron as electron } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const [executablePath, expectedEncoder] = process.argv.slice(2)
const fail = (message) => {
  console.error(`FAIL: ${message}`)
  process.exit(1)
}
if (!executablePath || !existsSync(executablePath)) fail(`no app at ${executablePath}`)

const userData = await mkdtemp(join(tmpdir(), 'phcapture-packaged-'))
const env = { ...process.env, PHCAPTURE_USER_DATA: userData }
delete env.PHCAPTURE_FFMPEG
delete env.ELECTRON_RENDERER_URL
const app = await electron.launch({ executablePath, args: process.platform === 'linux' ? ['--no-sandbox'] : [], env })
try {
  // A new user sees only the capture bar; its Settings button opens the main window.
  const bar = await app.firstWindow()
  await bar.getByRole('button', { name: 'Settings and home' }).waitFor({ timeout: 30_000 })
  if (app.windows().length !== 1) fail('more than the capture bar opened at launch')
  const opened = app.waitForEvent('window')
  await bar.getByRole('button', { name: 'Settings and home' }).click()
  const page = await opened
  await page.getByRole('heading', { name: 'Home' }).waitFor({ timeout: 30_000 })
  const report = await page.evaluate(async () => {
    const status = async (url) => (await fetch(url).catch(() => ({ status: 'blocked' }))).status
    const support = await window.phcapture.recording.support()
    const updates = await window.phcapture.updates.getState()
    return {
      model: await status('phcapture-asset://segmentation/selfie_segmenter.tflite'),
      runtime: await status('phcapture-asset://segmentation/vision_wasm_internal.wasm'),
      loader: await status('phcapture-asset://segmentation/vision_wasm_internal.js'),
      mp4: support.data.mp4,
      gif: support.data.gif,
      updates: updates.data.status,
      version: updates.data.currentVersion
    }
  })
  const resources = await app.evaluate(() => process.resourcesPath)
  report.updateConfig = existsSync(join(resources, 'app-update.yml'))
  console.log(JSON.stringify(report, null, 2))
  if (report.model !== 200 || report.runtime !== 200 || report.loader !== 200) fail('camera background files are missing from the package')
  if (!report.mp4.available) fail('the bundled FFmpeg was not found')
  if (expectedEncoder && report.mp4.encoder !== expectedEncoder) fail(`expected ${expectedEncoder}, got ${report.mp4.encoder}`)
  if (!report.gif) fail('the bundled FFmpeg cannot make GIFs')
  if (report.updates === 'unsupported') fail('updates are off in a packaged build')
  if (!report.updateConfig) fail('app-update.yml is missing, so updates cannot find the release feed')
  console.log('OK: packaged app')
} finally {
  await app.close()
  await rm(userData, { recursive: true, force: true }).catch(() => {})
}
