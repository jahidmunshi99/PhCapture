import { describe, expect, it } from 'vitest'
import {
  activeDuration,
  buildMp4Args,
  cropForFrame,
  formatBytes,
  formatDuration,
  parseEncoders,
  parseFfmpegTime,
  parseProbe,
  pickH264Encoder,
  recordingFileName,
  regionToFractions,
  systemAudioSupport,
  validateRecordingRequest
} from './recording.js'

describe('validateRecordingRequest', () => {
  const good = { source: { kind: 'display', id: '1' }, preset: 'balanced', microphone: null, systemAudio: false }
  it('accepts a complete request', () => {
    expect(validateRecordingRequest(good).ok).toBe(true)
    expect(validateRecordingRequest({ ...good, source: { kind: 'region' }, microphone: { deviceId: 'abc' } }).ok).toBe(true)
  })
  it('accepts starting on a click or after 3 or 5 seconds only', () => {
    for (const startDelay of [0, 3, 5]) expect(validateRecordingRequest({ ...good, startDelay }).ok).toBe(true)
    for (const startDelay of [1, -3, '3', null]) expect(validateRecordingRequest({ ...good, startDelay }).ok).toBe(false)
  })
  it('rejects unknown sources, presets and malformed audio choices', () => {
    expect(validateRecordingRequest(null).ok).toBe(false)
    expect(validateRecordingRequest({ ...good, source: { kind: 'tab', id: '1' } }).ok).toBe(false)
    expect(validateRecordingRequest({ ...good, source: { kind: 'window' } }).ok).toBe(false)
    expect(validateRecordingRequest({ ...good, preset: 'ultra' }).ok).toBe(false)
    expect(validateRecordingRequest({ ...good, microphone: { deviceId: 5 } }).ok).toBe(false)
    expect(validateRecordingRequest({ ...good, systemAudio: 'yes' }).ok).toBe(false)
  })
})

describe('formatting', () => {
  it('formats durations and sizes', () => {
    expect(formatDuration(7400)).toBe('0:07')
    expect(formatDuration(245000)).toBe('4:05')
    expect(formatDuration(3723000)).toBe('1:02:03')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(25 * 1024 * 1024)).toBe('25 MB')
  })
  it('names recordings by date and time', () => {
    expect(recordingFileName('mp4', new Date(2026, 11, 16, 9, 5, 3))).toBe('Recording 2026-12-16 at 09.05.03.mp4')
  })
})

describe('activeDuration', () => {
  it('leaves out paused time and counts the running stretch', () => {
    const segments = [
      { start: 0, end: 1000 },
      { start: 5000, end: null }
    ]
    expect(activeDuration(segments, 7000)).toBe(3000)
  })
})

describe('region cropping', () => {
  it('converts a pixel region to fractions and back to an even crop', () => {
    const f = regionToFractions({ x: 100, y: 50, width: 801, height: 401 }, 2000, 1000)
    expect(f).toEqual({ x: 0.05, y: 0.05, width: 0.4005, height: 0.401 })
    // The capture may deliver frames at a different size; the crop follows it.
    expect(cropForFrame(f, 1000, 500)).toEqual({ x: 50, y: 25, width: 400, height: 200 })
    expect(cropForFrame(null, 1367, 769)).toEqual({ x: 0, y: 0, width: 1366, height: 768 })
  })
  it('keeps the crop inside the frame', () => {
    const f = regionToFractions({ x: 1900, y: 900, width: 500, height: 500 }, 2000, 1000)
    const crop = cropForFrame(f, 2000, 1000)
    expect(crop.x + crop.width).toBeLessThanOrEqual(2000)
    expect(crop.y + crop.height).toBeLessThanOrEqual(1000)
    expect(regionToFractions({ x: 0, y: 0, width: 0, height: 10 }, 100, 100)).toBeNull()
  })
})

describe('systemAudioSupport', () => {
  it('reports support per platform and macOS version', () => {
    expect(systemAudioSupport('win32').available).toBe(true)
    expect(systemAudioSupport('darwin', '23.2.0').available).toBe(true)
    expect(systemAudioSupport('darwin', '21.6.0').available).toBe(false)
    expect(systemAudioSupport('linux').available).toBe(false)
  })
})

describe('FFmpeg helpers', () => {
  it('reads encoder names and prefers the platform encoder', () => {
    const list = parseEncoders(' V....D libx264    libx264 H.264\n V..... h264_mf    MediaFoundation\n A....D aac   AAC\n')
    expect(list).toEqual(['libx264', 'h264_mf', 'aac'])
    expect(pickH264Encoder('win32', list)).toBe('h264_mf')
    expect(pickH264Encoder('darwin', ['h264_videotoolbox', 'aac'])).toBe('h264_videotoolbox')
    expect(pickH264Encoder('darwin', ['aac'])).toBeNull()
  })

  it('builds MP4 arguments that never upscale and keep sizes even', () => {
    const args = buildMp4Args({ input: 'in.webm', output: 'out.mp4', encoder: 'h264_mf', preset: 'balanced', hasAudio: true })
    expect(args).toContain('scale=-2:2*trunc(min(ih\\,1080)/2)')
    expect(args.slice(args.indexOf('-c:a'), args.indexOf('-c:a') + 2)).toEqual(['-c:a', 'aac'])
    expect(args.at(-1)).toBe('out.mp4')
    const high = buildMp4Args({ input: 'in.webm', output: 'o.mp4', encoder: 'libx264', preset: 'high', hasAudio: false })
    expect(high).toContain('scale=trunc(iw/2)*2:trunc(ih/2)*2')
    expect(high).not.toContain('-c:a')
    expect(high[high.indexOf('-r') + 1]).toBe('60')
  })

  it('parses progress and probe output', () => {
    expect(parseFfmpegTime('frame=1 time=00:00:01.50 bitrate\\rframe=2 time=00:01:02.25')).toBe(62250)
    expect(parseFfmpegTime('nothing')).toBeNull()
    const probe = parseProbe(
      "Input #0, mov,mp4, from 'a.mp4':\n  Duration: 00:00:05.04, start: 0.000000\n  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(progressive), 1280x720, 1000 kb/s, 30 fps\n  Stream #0:1[0x2](und): Audio: aac (LC), 48000 Hz, stereo\n"
    )
    expect(probe).toEqual({ durationMs: 5040, width: 1280, height: 720, hasAudio: true, videoCodec: 'h264' })
  })
})
