import { validateWebcamLayout } from './webcam.js'
import { CAMERA_BACKGROUNDS } from './cameraBackground.js'

// Recording presets and pure helpers shared by the main process, the recorder
// window and the interface. Nothing here touches Electron or the file system.

export const RECORDING_PRESETS = Object.freeze({
  balanced: { id: 'balanced', label: 'Balanced', detail: 'Up to 1080p, 30 FPS', maxHeight: 1080, fps: 30, videoKbps: 8000 },
  high: { id: 'high', label: 'High quality', detail: 'Source resolution, up to 60 FPS', maxHeight: null, fps: 60, videoKbps: 16000 },
  small: { id: 'small', label: 'Smaller file', detail: 'Up to 720p, 30 FPS', maxHeight: 720, fps: 30, videoKbps: 3500 }
})
export const PRESET_IDS = Object.keys(RECORDING_PRESETS)
export const SOURCE_KINDS = ['display', 'window', 'region']
export const AUDIO_KBPS = 160

// Recording states, in the order a session normally moves through them.
export const REC_STATES = ['idle', 'preparing', 'ready', 'countdown', 'recording', 'paused', 'finalizing', 'done', 'error']
// Seconds from the recording bar appearing to recording starting by itself.
// 0 means it waits in the 'ready' state until the user presses Start.
export const START_DELAYS = [0, 3, 5]
export const START_DELAY_OPTIONS = [
  { value: 0, label: 'When I click' },
  { value: 3, label: 'After 3 s' },
  { value: 5, label: 'After 5 s' }
]

// Everything the main process accepts from the page to start a recording.
export function validateRecordingRequest(request) {
  if (!request || typeof request !== 'object') return { ok: false, error: 'Recording settings are missing.' }
  const { source, preset, microphone, systemAudio } = request
  if (!source || !SOURCE_KINDS.includes(source.kind)) return { ok: false, error: 'Choose what to record.' }
  if (source.kind !== 'region' && (typeof source.id !== 'string' || source.id.length === 0)) {
    return { ok: false, error: 'Choose a display or window to record.' }
  }
  if (!PRESET_IDS.includes(preset)) return { ok: false, error: 'Choose a quality preset.' }
  if (microphone !== null && microphone !== undefined) {
    if (typeof microphone !== 'object' || typeof microphone.deviceId !== 'string' || microphone.deviceId.length > 512) {
      return { ok: false, error: 'Choose a microphone.' }
    }
  }
  if (typeof systemAudio !== 'boolean') return { ok: false, error: 'System audio must be on or off.' }
  const { webcam, annotations, startDelay } = request
  if (startDelay !== undefined && !START_DELAYS.includes(startDelay)) return { ok: false, error: 'Choose how the recording starts.' }
  if (webcam !== null && webcam !== undefined) {
    if (typeof webcam !== 'object' || typeof webcam.deviceId !== 'string' || webcam.deviceId.length > 512 || !validateWebcamLayout(webcam.layout)) {
      return { ok: false, error: 'The webcam settings are not valid.' }
    }
    if (webcam.background !== undefined && !CAMERA_BACKGROUNDS.includes(webcam.background)) {
      return { ok: false, error: 'The camera background is not valid.' }
    }
    if (webcam.preview !== undefined && typeof webcam.preview !== 'boolean') {
      return { ok: false, error: 'The on-screen camera preview must be on or off.' }
    }
  }
  if (annotations !== undefined && typeof annotations !== 'boolean') return { ok: false, error: 'Drawing must be on or off.' }
  return { ok: true }
}

// "2026-12-16 at 14.03.27" style names, matching screenshots.
export function recordingFileName(extension, date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}.${pad(date.getMinutes())}.${pad(date.getSeconds())}`
  return `Recording ${day} at ${time}.${extension}`
}

// 0:07, 4:05, 1:02:03
export function formatDuration(ms) {
  const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = n / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`
}

// Elapsed recording time that leaves out paused stretches.
// segments: [{ start, end|null }] in milliseconds from any monotonic clock.
export function activeDuration(segments, now) {
  return segments.reduce((sum, { start, end }) => sum + Math.max(0, (end ?? now) - start), 0)
}

// A region selected in display pixels, as fractions of the display, so the
// recorder can apply it to whatever frame size the capture actually delivers.
export function regionToFractions(rect, displayWidth, displayHeight) {
  if (!rect || displayWidth <= 0 || displayHeight <= 0) return null
  const clamp = (v) => Math.min(1, Math.max(0, v))
  const x = clamp(rect.x / displayWidth)
  const y = clamp(rect.y / displayHeight)
  const width = clamp(rect.width / displayWidth)
  const height = clamp(rect.height / displayHeight)
  if (width <= 0 || height <= 0) return null
  return { x, y, width: Math.min(width, 1 - x), height: Math.min(height, 1 - y) }
}

// The pixel crop for a frame of frameWidth x frameHeight. Sizes are even,
// because H.264 with 4:2:0 colour needs even width and height.
export function cropForFrame(fractions, frameWidth, frameHeight) {
  const even = (v) => Math.max(2, Math.floor(v / 2) * 2)
  if (!fractions) return { x: 0, y: 0, width: even(frameWidth), height: even(frameHeight) }
  const x = Math.round(fractions.x * frameWidth)
  const y = Math.round(fractions.y * frameHeight)
  const width = even(Math.min(fractions.width * frameWidth, frameWidth - x))
  const height = even(Math.min(fractions.height * frameHeight, frameHeight - y))
  return { x, y, width, height }
}

// System audio support by platform (docs/phase-0/feasibility-report.md §2.3).
// darwinRelease is os.release() on macOS: Darwin 22 = macOS 13, 23 = macOS 14.
export function systemAudioSupport(platform, darwinRelease = '') {
  if (platform === 'win32') return { available: true, note: 'Records everything your computer plays, including PhCapture sounds.' }
  if (platform === 'darwin') {
    const major = Number.parseInt(String(darwinRelease).split('.')[0], 10)
    if (Number.isFinite(major) && major >= 22) {
      return { available: true, note: 'macOS asks for System Audio Recording permission the first time.' }
    }
    return { available: false, note: 'System audio needs macOS 13 or later.' }
  }
  return { available: false, note: 'System audio is not supported on this system yet.' }
}

// H.264 encoders in order of preference. LGPL builds have no libx264, so the
// platform encoders come first; libx264 is only used by development builds
// that point PHCAPTURE_FFMPEG at a system FFmpeg.
const ENCODER_PREFERENCE = {
  darwin: ['h264_videotoolbox', 'libopenh264', 'libx264'],
  win32: ['h264_mf', 'libopenh264', 'libx264'],
  linux: ['libopenh264', 'libx264']
}

export function pickH264Encoder(platform, available) {
  const list = ENCODER_PREFERENCE[platform] ?? ENCODER_PREFERENCE.linux
  return list.find((name) => available.includes(name)) ?? null
}

// Encoder names from `ffmpeg -hide_banner -encoders`.
export function parseEncoders(output) {
  const names = []
  for (const line of String(output).split(/\r?\n/)) {
    const match = /^\s*[VAS][A-Z.]{5}\s+(\S+)/.exec(line)
    if (match) names.push(match[1])
  }
  return names
}

// Arguments that turn the recorder's WebM into MP4 (H.264 + AAC).
export function buildMp4Args({ input, output, encoder, preset, hasAudio }) {
  const p = RECORDING_PRESETS[preset] ?? RECORDING_PRESETS.balanced
  // Never upscale; keep both sides even.
  const scale = p.maxHeight ? `scale=-2:2*trunc(min(ih\\,${p.maxHeight})/2)` : 'scale=trunc(iw/2)*2:trunc(ih/2)*2'
  const args = ['-hide_banner', '-nostdin', '-y', '-i', input, '-map', '0:v:0']
  if (hasAudio) args.push('-map', '0:a:0?')
  args.push('-vf', scale, '-r', String(p.fps), '-c:v', encoder, '-pix_fmt', 'yuv420p', '-b:v', `${p.videoKbps}k`)
  if (encoder === 'libx264') args.push('-preset', 'veryfast')
  if (encoder === 'h264_videotoolbox') args.push('-allow_sw', '1')
  if (hasAudio) args.push('-c:a', 'aac', '-b:a', `${AUDIO_KBPS}k`)
  args.push('-movflags', '+faststart', output)
  return args
}

// "time=00:01:02.50" in FFmpeg's progress output, as milliseconds.
export function parseFfmpegTime(text) {
  const matches = [...String(text).matchAll(/time=(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/g)]
  if (matches.length === 0) return null
  const [, h, m, s] = matches[matches.length - 1]
  return Math.round((Number(h) * 3600 + Number(m) * 60 + Number(s)) * 1000)
}

// "Duration: 00:00:05.04" and the first video stream size from `ffmpeg -i`.
export function parseProbe(text) {
  const out = { durationMs: null, width: null, height: null, hasAudio: false, videoCodec: null }
  const duration = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(text)
  if (duration) out.durationMs = Math.round((Number(duration[1]) * 3600 + Number(duration[2]) * 60 + Number(duration[3])) * 1000)
  const video = /Stream #\S+.*Video:\s*(\w+)[^\n]*?\s(\d{2,5})x(\d{2,5})/.exec(text)
  if (video) {
    out.videoCodec = video[1]
    out.width = Number(video[2])
    out.height = Number(video[3])
  }
  out.hasAudio = /Stream #\S+.*Audio:/.test(text)
  return out
}
