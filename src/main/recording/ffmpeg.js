import { app } from 'electron'
import { spawn } from 'node:child_process'
import { access, constants } from 'node:fs/promises'
import { join } from 'node:path'
import { buildMp4Args, parseEncoders, parseFfmpegTime, parseProbe, pickH264Encoder } from '@shared/recording.js'
import { buildExportArgs } from '@shared/exportPresets.js'

// FFmpeg runs as a separate process (13-OPEN-SOURCE-LICENSING.md §2).
// Where it is looked for, in order:
//   1. PHCAPTURE_FFMPEG, for development and tests.
//   2. The LGPL build shipped inside the app (resources/ffmpeg).
//   3. vendor/ffmpeg/<platform>-<arch> in a development checkout.
// A system FFmpeg is never picked up silently, because its licence is unknown.

const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
let cached // Promise of { path, encoder, gif } | null

async function isExecutable(path) {
  try {
    await access(path, process.platform === 'win32' ? constants.F_OK : constants.X_OK)
    return true
  } catch {
    return false
  }
}

function candidates() {
  const list = []
  if (process.env.PHCAPTURE_FFMPEG) list.push(process.env.PHCAPTURE_FFMPEG)
  if (app.isPackaged) list.push(join(process.resourcesPath, 'ffmpeg', exe))
  else list.push(join(app.getAppPath(), 'vendor', 'ffmpeg', `${process.platform}-${process.arch}`, exe))
  return list
}

function run(path, args, { onStderr, timeoutMs = 0 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(path, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    let timer = null
    if (timeoutMs > 0) timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
    child.stdout.on('data', (data) => {
      stdout += data
    })
    child.stderr.on('data', (data) => {
      const text = data.toString()
      // Keep only the tail so a long conversion cannot grow memory without bound.
      stderr = (stderr + text).slice(-20000)
      onStderr?.(text)
    })
    child.on('error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, stdout, stderr })
    })
  })
}

// Returns { path, encoder, gif } or null when no usable FFmpeg is present.
// The lookup runs once; callers that arrive while it runs wait for the same answer.
export function findFfmpeg() {
  cached ??= lookUp()
  return cached
}

async function lookUp() {
  for (const path of candidates()) {
    if (!(await isExecutable(path))) continue
    try {
      const { code, stdout } = await run(path, ['-hide_banner', '-encoders'], { timeoutMs: 15000 })
      if (code !== 0) continue
      const encoders = parseEncoders(stdout)
      const encoder = pickH264Encoder(process.platform, encoders)
      if (encoder && encoders.includes('aac')) return { path, encoder, gif: encoders.includes('gif') }
    } catch (error) {
      console.warn('[ffmpeg] could not run', path, error.message)
    }
  }
  return null
}

export async function probe(ffmpegPath, file) {
  // `ffmpeg -i` with no output exits with code 1 but prints the stream details.
  const { stderr } = await run(ffmpegPath, ['-hide_banner', '-nostdin', '-i', file], { timeoutMs: 30000 })
  return parseProbe(stderr)
}

// Converts the recorder's WebM to MP4. onProgress gets 0..1 when the length is known.
export async function convertToMp4({ ffmpeg, input, output, preset, hasAudio, durationMs, onProgress }) {
  const args = buildMp4Args({ input, output, encoder: ffmpeg.encoder, preset, hasAudio })
  const { code, stderr } = await run(ffmpeg.path, args, {
    onStderr: (text) => {
      const ms = parseFfmpegTime(text)
      if (ms !== null && durationMs > 0) onProgress?.(Math.min(1, ms / durationMs))
    }
  })
  if (code !== 0) {
    const lastLines = stderr.trim().split(/\r?\n/).slice(-4).join(' ')
    throw new Error(`FFmpeg could not create the MP4 (exit ${code}). ${lastLines}`)
  }
  const info = await probe(ffmpeg.path, output)
  if (!info.width || !info.durationMs) throw new Error('The MP4 file was created but could not be read back.')
  return info
}

// Makes an export (see src/shared/exportPresets.js). onProgress gets 0..1.
export async function exportWithPreset({ ffmpeg, input, output, preset, hasAudio, durationMs, onProgress }) {
  const args = buildExportArgs({ input, output, preset, encoder: ffmpeg.encoder, hasAudio })
  const { code, stderr } = await run(ffmpeg.path, args, {
    onStderr: (text) => {
      const ms = parseFfmpegTime(text)
      if (ms !== null && durationMs > 0) onProgress?.(Math.min(1, ms / durationMs))
    }
  })
  if (code !== 0) {
    const lastLines = stderr.trim().split(/\r?\n/).slice(-4).join(' ')
    throw new Error(`FFmpeg could not export the file (exit ${code}). ${lastLines}`)
  }
  return probe(ffmpeg.path, output)
}

// For tests: forget the cached lookup.
export function resetFfmpegCache() {
  cached = undefined
}
