import { app, shell } from 'electron'
import { mkdir, rename, rm, stat } from 'node:fs/promises'
import { basename, dirname, extname, join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { checkNewName, exportBlocker, exportFileName, findExportPreset } from '@shared/exportPresets.js'
import { exportWithPreset, findFfmpeg, probe } from './ffmpeg.js'
import { addToLibrary, placeInFolder, readLibrary, removeFromLibrary, updateLibraryEntry } from './storage.js'

// The Recordings library (Phase 5): rename, move to the trash, forget a
// missing file and export with a preset. Only files already in the library
// can be touched; a page can never name an arbitrary path.

export class LibraryError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

async function exists(path) {
  try {
    return (await stat(path)).isFile()
  } catch {
    return false
  }
}

async function entryFor(path) {
  const entry = (await readLibrary()).find((item) => item.path === path)
  if (!entry) throw new LibraryError('UNKNOWN', 'Unknown file.')
  return entry
}

async function existingEntry(path) {
  const entry = await entryFor(path)
  if (!(await exists(path))) throw new LibraryError('MISSING', 'The file was moved or deleted.')
  return entry
}

export function createLibrary({ isBusy, onExportProgress }) {
  let exporting = null

  // Every entry, marked when its file is no longer there.
  async function list() {
    const items = await readLibrary()
    return Promise.all(items.map(async (item) => ({ ...item, missing: !(await exists(item.path)) })))
  }

  async function renameRecording(path, newName) {
    const entry = await existingEntry(path)
    const check = checkNewName(newName)
    if (!check.ok) throw new LibraryError('INVALID', check.error)
    const target = join(dirname(path), `${check.name}${extname(path)}`)
    if (target === path) return entry
    if (await exists(target)) throw new LibraryError('EXISTS', 'A file with that name already exists.')
    await rename(path, target)
    await updateLibraryEntry(path, { path: target, name: basename(target) })
    return { ...entry, path: target, name: basename(target) }
  }

  // Moves the file to the Recycle Bin or Bin, so it can still be restored.
  async function trash(path) {
    await entryFor(path)
    if (await exists(path)) await shell.trashItem(path)
    await removeFromLibrary(path)
    return {}
  }

  async function forget(path) {
    await entryFor(path)
    await removeFromLibrary(path)
    return {}
  }

  async function exportRecording(path, presetId) {
    if (isBusy()) throw new LibraryError('BUSY', 'Finish the recording first.')
    if (exporting) throw new LibraryError('BUSY', 'Another export is still running.')
    const entry = await existingEntry(path)
    const preset = findExportPreset(presetId)
    const ffmpeg = await findFfmpeg()
    if (!ffmpeg) throw new LibraryError('NO_FFMPEG', 'Exports need FFmpeg, which this build does not include.')
    const info = await probe(ffmpeg.path, path)
    const blocker = exportBlocker(preset, { durationMs: info.durationMs ?? entry.durationMs ?? 0, hasAudio: info.hasAudio, canGif: ffmpeg.gif })
    if (blocker) throw new LibraryError('INVALID', blocker)

    const workDir = join(app.getPath('userData'), 'exports', randomUUID())
    await mkdir(workDir, { recursive: true })
    exporting = { path, presetId }
    const progress = (value) => onExportProgress({ path, presetId, progress: value })
    progress(0)
    try {
      const temp = join(workDir, `export.${preset.ext}`)
      const result = await exportWithPreset({
        ffmpeg,
        input: path,
        output: temp,
        preset,
        hasAudio: info.hasAudio,
        durationMs: info.durationMs ?? entry.durationMs ?? 0,
        onProgress: progress
      })
      const target = await placeInFolder(temp, dirname(path), exportFileName(entry.name, preset))
      const { size } = await stat(target)
      const exported = {
        path: target,
        name: basename(target),
        kind: 'export',
        format: preset.ext,
        exportOf: entry.name,
        durationMs: result.durationMs ?? info.durationMs,
        width: preset.audioOnly ? null : result.width,
        height: preset.audioOnly ? null : result.height,
        hasAudio: preset.id !== 'gif' && info.hasAudio,
        bytes: size,
        createdAt: new Date().toISOString()
      }
      await addToLibrary(exported)
      return exported
    } finally {
      exporting = null
      onExportProgress({ path, presetId, progress: null })
      await rm(workDir, { recursive: true, force: true }).catch(() => {})
    }
  }

  return { list, rename: renameRecording, trash, forget, exportRecording, isExporting: () => Boolean(exporting) }
}
