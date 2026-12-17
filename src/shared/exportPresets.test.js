import { describe, expect, it } from 'vitest'
import { buildExportArgs, checkNewName, exportBlocker, exportFileName, findExportPreset } from './exportPresets.js'

describe('export presets', () => {
  it('names exports after the original', () => {
    expect(exportFileName('Recording 2026-12-17 at 10.00.00.mp4', findExportPreset('mp4-720'))).toBe('Recording 2026-12-17 at 10.00.00 (720p).mp4')
    expect(exportFileName('Demo.webm', findExportPreset('gif'))).toBe('Demo (GIF).gif')
    expect(exportFileName('Demo.mp4', findExportPreset('m4a'))).toBe('Demo (audio).m4a')
  })

  it('explains why a preset does not fit', () => {
    const facts = { durationMs: 30_000, hasAudio: true, canGif: true }
    expect(exportBlocker(findExportPreset('gif'), facts)).toBeNull()
    expect(exportBlocker(findExportPreset('gif'), { ...facts, durationMs: 61_000 })).toMatch(/60 seconds/)
    expect(exportBlocker(findExportPreset('gif'), { ...facts, canGif: false })).toMatch(/cannot make GIFs/)
    expect(exportBlocker(findExportPreset('m4a'), { ...facts, hasAudio: false })).toBe('This recording has no sound.')
    expect(exportBlocker(null, facts)).toBe('Unknown export preset.')
  })

  it('builds FFmpeg arguments that never upscale', () => {
    const args = buildExportArgs({ input: 'in.mp4', output: 'out.mp4', preset: findExportPreset('mp4-720'), encoder: 'h264_mf', hasAudio: true })
    expect(args).toContain('scale=-2:2*trunc(min(ih\\,720)/2)')
    expect(args.slice(-1)).toEqual(['out.mp4'])
    expect(args).toContain('aac')
    const gif = buildExportArgs({ input: 'in.mp4', output: 'out.gif', preset: findExportPreset('gif'), encoder: 'h264_mf', hasAudio: true })
    expect(gif.join(' ')).toMatch(/palettegen.*paletteuse/)
    expect(gif).not.toContain('aac')
    const audio = buildExportArgs({ input: 'in.mp4', output: 'out.m4a', preset: findExportPreset('m4a'), encoder: 'h264_mf', hasAudio: true })
    expect(audio).toContain('-vn')
  })

  it('checks new names for both systems', () => {
    expect(checkNewName('  Team demo  ')).toEqual({ ok: true, name: 'Team demo' })
    expect(checkNewName('').ok).toBe(false)
    expect(checkNewName('../secret').ok).toBe(false)
    expect(checkNewName('a:b').ok).toBe(false)
    expect(checkNewName('CON').ok).toBe(false)
    expect(checkNewName('name.').ok).toBe(false)
    expect(checkNewName('.hidden').ok).toBe(false)
    expect(checkNewName('tab\there').ok).toBe(false)
    expect(checkNewName('x'.repeat(181)).ok).toBe(false)
  })
})
