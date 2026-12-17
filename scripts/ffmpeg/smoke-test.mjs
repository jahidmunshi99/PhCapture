// Checks an FFmpeg build the way PhCapture uses it:
//   node scripts/ffmpeg/smoke-test.mjs <path-to-ffmpeg> [expected-encoder]
// It must be LGPL, offer the expected H.264 encoder and AAC, and turn the
// sample recorder WebM into a playable MP4 with the app's own arguments.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { buildMp4Args, parseEncoders, parseProbe, pickH264Encoder } from '../../src/shared/recording.js'
import { buildExportArgs, findExportPreset } from '../../src/shared/exportPresets.js'

const [ffmpeg, expected] = process.argv.slice(2)
const fail = (message) => {
  console.error(`FAIL: ${message}`)
  process.exit(1)
}
if (!ffmpeg) fail('usage: smoke-test.mjs <ffmpeg> [encoder]')

// `ffmpeg -L` prints the licence notice, wrapped over several lines.
const notice = execFileSync(ffmpeg, ['-hide_banner', '-L'], { encoding: 'utf8' }).replace(/\s+/g, ' ')
if (!/GNU Lesser General Public License/.test(notice) || /terms of the GNU General Public License/.test(notice)) {
  fail(`the build does not report the LGPL licence: ${notice.slice(0, 300)}`)
}
const buildconf = execFileSync(ffmpeg, ['-hide_banner', '-buildconf'], { encoding: 'utf8' })
if (/--enable-gpl|--enable-nonfree/.test(buildconf)) fail('GPL or non-free options are enabled')

const encoders = parseEncoders(execFileSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8' }))
const encoder = pickH264Encoder(process.platform, encoders)
if (!encoder || !encoders.includes('aac')) fail(`missing encoders, found: ${encoders.join(', ')}`)
if (expected && encoder !== expected) fail(`expected ${expected}, got ${encoder}`)

const dir = mkdtempSync(join(tmpdir(), 'phcapture-ffmpeg-'))
try {
  const input = join(import.meta.dirname, '../../tests/fixtures/sample-vp9-opus.webm')
  const output = join(dir, 'out.mp4')
  const run = spawnSync(ffmpeg, buildMp4Args({ input, output, encoder, preset: 'balanced', hasAudio: true }), { encoding: 'utf8' })
  if (run.status !== 0) fail(`conversion failed:\n${run.stderr.slice(-3000)}`)
  const probe = parseProbe(spawnSync(ffmpeg, ['-hide_banner', '-i', output], { encoding: 'utf8' }).stderr)
  console.log(JSON.stringify({ encoder, ...probe }))
  if (probe.videoCodec !== 'h264') fail('output is not H.264')
  if (!probe.hasAudio) fail('output has no audio')
  // The sample is 321 x 241; the output must be even-sized and not upscaled.
  if (probe.width !== 320 || probe.height !== 240) fail(`unexpected size ${probe.width}x${probe.height}`)
  if (probe.durationMs < 1800 || probe.durationMs > 2300) fail(`unexpected duration ${probe.durationMs} ms`)
  console.log('OK: LGPL build converts the recorder format to MP4')

  // Export presets: 480p MP4, animated GIF and audio only, from the MP4 above.
  if (!encoders.includes('gif')) fail('the GIF encoder is missing')
  for (const id of ['mp4-480', 'gif', 'm4a']) {
    const preset = findExportPreset(id)
    const exported = join(dir, `export.${preset.ext}`)
    const exportRun = spawnSync(ffmpeg, buildExportArgs({ input: output, output: exported, preset, encoder, hasAudio: true }), { encoding: 'utf8' })
    if (exportRun.status !== 0) fail(`${id} export failed:\n${exportRun.stderr.slice(-3000)}`)
    const info = parseProbe(spawnSync(ffmpeg, ['-hide_banner', '-i', exported], { encoding: 'utf8' }).stderr)
    console.log(JSON.stringify({ id, ...info }))
    if (id === 'gif' && info.videoCodec !== 'gif') fail('the GIF export is not a GIF')
    if (id === 'm4a' && (info.width || !info.hasAudio)) fail('the audio export is not audio only')
    if (id === 'mp4-480' && info.videoCodec !== 'h264') fail('the 480p export is not H.264')
  }
  console.log('OK: export presets work')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
