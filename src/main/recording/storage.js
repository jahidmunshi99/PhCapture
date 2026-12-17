import { app } from 'electron'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { copyFile, link, mkdir, open, readdir, readFile, rename, rm, stat, statfs, unlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { numberedFileName } from '@shared/capture.js'

// Each recording streams into its own folder under user data:
//   recording-sessions/<id>/session.json   what was being recorded, and its state
//   recording-sessions/<id>/capture.webm   MediaRecorder output, appended every second
// The folder is removed once the finished file is safely in the save folder,
// so anything left behind at launch is an interrupted recording (REC-10).

const MAX_CHUNK_BYTES = 64 * 1024 * 1024
const MAX_LIBRARY = 500
const ID_PATTERN = /^[0-9a-f-]{36}$/

export const sessionsRoot = () => join(app.getPath('userData'), 'recording-sessions')

async function writeJson(path, data) {
  const temp = `${path}.tmp`
  await writeFile(temp, JSON.stringify(data, null, 2), 'utf8')
  await rename(temp, path)
}

export async function createSession(meta) {
  const id = randomUUID()
  const dir = join(sessionsRoot(), id)
  await mkdir(dir, { recursive: true })
  const webmPath = join(dir, 'capture.webm')
  const handle = await open(webmPath, 'wx')
  const session = {
    id,
    dir,
    webmPath,
    handle,
    bytes: 0,
    chunks: 0,
    queue: Promise.resolve(),
    writeError: null,
    meta: { ...meta, id, state: 'recording', startedAt: new Date().toISOString() }
  }
  await writeJson(join(dir, 'session.json'), session.meta)
  return session
}

export async function updateSessionMeta(session, patch) {
  session.meta = { ...session.meta, ...patch }
  await writeJson(join(session.dir, 'session.json'), session.meta)
}

// Chunks are written strictly in order; a failed write is remembered and reported.
export function appendChunk(session, bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) return session.queue
  if (bytes.byteLength > MAX_CHUNK_BYTES) {
    session.writeError = new Error('A recording chunk was unexpectedly large.')
    return session.queue
  }
  session.queue = session.queue.then(async () => {
    if (session.writeError || !session.handle) return
    try {
      await session.handle.write(bytes)
      session.bytes += bytes.byteLength
      session.chunks += 1
    } catch (error) {
      session.writeError = error
    }
  })
  return session.queue
}

export async function closeSessionFile(session) {
  await session.queue
  if (session.handle) {
    await session.handle.close().catch(() => {})
    session.handle = null
  }
}

export async function removeSession(dirOrSession) {
  const dir = typeof dirOrSession === 'string' ? dirOrSession : dirOrSession.dir
  await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {})
}

// Free space on the drive that holds path, in bytes (null if unknown).
export async function freeSpace(path) {
  try {
    const info = await statfs(path)
    return info.bavail * info.bsize
  } catch {
    return null
  }
}

// Moves a finished file into the save folder under a name that does not exist yet.
// Never replaces an existing file.
export async function placeInFolder(source, folder, fileName) {
  await mkdir(folder, { recursive: true })
  for (let attempt = 1; attempt < 1000; attempt += 1) {
    const target = join(folder, numberedFileName(fileName, attempt))
    try {
      // link() fails if the target exists, which makes the name check atomic.
      await link(source, target)
      await unlink(source).catch(() => {})
      return target
    } catch (error) {
      if (error.code === 'EEXIST') continue
      if (!['EXDEV', 'EPERM', 'ENOTSUP', 'EACCES', 'EISDIR', 'ENOSYS'].includes(error.code)) throw error
      // Different drive or a file system without hard links: copy, refusing to overwrite.
      try {
        await copyFile(source, target, constants.COPYFILE_EXCL)
        await unlink(source).catch(() => {})
        return target
      } catch (copyError) {
        if (copyError.code === 'EEXIST') continue
        throw copyError
      }
    }
  }
  throw new Error('Could not find a free file name.')
}

// Interrupted recordings left from an earlier run.
export async function listRecoverable(activeIds = []) {
  let names = []
  try {
    names = await readdir(sessionsRoot())
  } catch {
    return []
  }
  const found = []
  for (const name of names) {
    if (!ID_PATTERN.test(name) || activeIds.includes(name)) continue
    const dir = join(sessionsRoot(), name)
    try {
      const meta = JSON.parse(await readFile(join(dir, 'session.json'), 'utf8'))
      const info = await stat(join(dir, 'capture.webm'))
      if (info.size === 0) {
        await removeSession(dir)
        continue
      }
      found.push({ id: name, dir, startedAt: meta.startedAt ?? null, source: meta.source ?? null, preset: meta.preset ?? 'balanced', bytes: info.size })
    } catch {
      // Incomplete folder without a usable file; leave it for a later cleanup.
    }
  }
  return found.sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))
}

export function isSessionId(id) {
  return typeof id === 'string' && ID_PATTERN.test(id)
}

// The Recordings page library: metadata only, newest first.
const libraryFile = () => join(app.getPath('userData'), 'recordings.json')

export async function readLibrary() {
  try {
    const list = JSON.parse(await readFile(libraryFile(), 'utf8'))
    return Array.isArray(list) ? list.filter((item) => item && typeof item.path === 'string') : []
  } catch {
    return []
  }
}

export async function addToLibrary(entry) {
  const list = [entry, ...(await readLibrary()).filter((item) => item.path !== entry.path)].slice(0, MAX_LIBRARY)
  await writeJson(libraryFile(), list)
  return list
}

// Replaces one library entry (matched by path) with a changed copy.
export async function updateLibraryEntry(path, patch) {
  const list = await readLibrary()
  const next = list.map((item) => (item.path === path ? { ...item, ...patch } : item))
  await writeJson(libraryFile(), next)
  return next
}

export async function removeFromLibrary(path) {
  const next = (await readLibrary()).filter((item) => item.path !== path)
  await writeJson(libraryFile(), next)
  return next
}
