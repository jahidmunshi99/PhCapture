// Export presets (Phase 5): make a new file from a saved recording for a
// particular use. The original is never changed.

export const EXPORT_PRESETS = Object.freeze([
  { id: 'mp4-1080', label: 'MP4 · 1080p', detail: 'Good for YouTube and presentations', ext: 'mp4', suffix: '1080p', maxHeight: 1080, fps: 30, videoKbps: 8000 },
  { id: 'mp4-720', label: 'MP4 · 720p', detail: 'Smaller, for sharing', ext: 'mp4', suffix: '720p', maxHeight: 720, fps: 30, videoKbps: 3500 },
  { id: 'mp4-480', label: 'MP4 · 480p', detail: 'Smallest, for email and chat', ext: 'mp4', suffix: '480p', maxHeight: 480, fps: 30, videoKbps: 1200 },
  { id: 'gif', label: 'Animated GIF', detail: 'Short clips up to 60 seconds, no sound', ext: 'gif', suffix: 'GIF', maxWidth: 800, fps: 12, maxSeconds: 60 },
  { id: 'm4a', label: 'Audio only', detail: 'M4A (AAC) sound track', ext: 'm4a', suffix: 'audio', audioOnly: true }
])

export const EXPORT_AUDIO_KBPS = 160

export const findExportPreset = (id) => EXPORT_PRESETS.find((p) => p.id === id) ?? null

// Why a preset cannot be used for a recording, or null when it can.
export function exportBlocker(preset, { durationMs, hasAudio, canGif }) {
  if (!preset) return 'Unknown export preset.'
  if (preset.audioOnly && !hasAudio) return 'This recording has no sound.'
  if (preset.id === 'gif') {
    if (!canGif) return 'This FFmpeg build cannot make GIFs.'
    if (durationMs > preset.maxSeconds * 1000) return `GIFs are limited to ${preset.maxSeconds} seconds. Export an MP4 instead.`
  }
  return null
}

// "Recording 2026-12-17 at 10.00.00.mp4" + 720p preset -> "Recording 2026-12-17 at 10.00.00 (720p).mp4"
export function exportFileName(sourceName, preset) {
  const base = String(sourceName).replace(/\.[^./\\]+$/, '')
  return `${base} (${preset.suffix}).${preset.ext}`
}

// FFmpeg arguments for an export. Video is never upscaled and sides stay even.
export function buildExportArgs({ input, output, preset, encoder, hasAudio }) {
  const args = ['-hide_banner', '-nostdin', '-y', '-i', input]
  if (preset.audioOnly) {
    return [...args, '-map', '0:a:0', '-vn', '-c:a', 'aac', '-b:a', `${EXPORT_AUDIO_KBPS}k`, '-f', 'mp4', '-movflags', '+faststart', output]
  }
  if (preset.id === 'gif') {
    // One pass with a palette made from the clip itself keeps colours clean.
    const filter = `[0:v]fps=${preset.fps},scale=w='min(${preset.maxWidth},iw)':h=-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a`
    return [...args, '-filter_complex', filter, '-loop', '0', '-f', 'gif', output]
  }
  const scale = `scale=-2:2*trunc(min(ih\\,${preset.maxHeight})/2)`
  args.push('-map', '0:v:0')
  if (hasAudio) args.push('-map', '0:a:0?')
  args.push('-vf', scale, '-r', String(preset.fps), '-c:v', encoder, '-pix_fmt', 'yuv420p', '-b:v', `${preset.videoKbps}k`)
  if (encoder === 'libx264') args.push('-preset', 'veryfast')
  if (encoder === 'h264_videotoolbox') args.push('-allow_sw', '1')
  if (hasAudio) args.push('-c:a', 'aac', '-b:a', `${EXPORT_AUDIO_KBPS}k`)
  args.push('-movflags', '+faststart', '-f', 'mp4', output)
  return args
}

// Characters Windows and macOS do not allow in file names, plus control characters.
const BAD_NAME = /[<>:"/\\|?*]/
const hasControlCharacter = (text) => [...text].some((c) => c.charCodeAt(0) < 32)
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

// Checks a new name (without extension) for a recording. Returns the trimmed name or an error.
export function checkNewName(name) {
  const clean = typeof name === 'string' ? name.trim() : ''
  if (!clean) return { ok: false, error: 'Enter a name.' }
  if (clean.length > 180) return { ok: false, error: 'The name is too long.' }
  if (BAD_NAME.test(clean) || hasControlCharacter(clean)) return { ok: false, error: 'A name cannot contain < > : " / \\ | ? or *.' }
  if (RESERVED.test(clean) || /[. ]$/.test(clean) || clean.startsWith('.')) return { ok: false, error: 'Choose a different name.' }
  return { ok: true, name: clean }
}
