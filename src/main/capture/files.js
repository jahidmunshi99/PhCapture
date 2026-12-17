import { app, clipboard, ClipboardItem, nativeImage, shell } from 'electron'
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { detectImageFormat, numberedFileName, screenshotFileName } from '@shared/capture.js'

const MAX_IMAGE_BYTES = 200 * 1024 * 1024
const MAX_RECENT = 20

function validateImageBytes(bytes, format) {
  const detected = detectImageFormat(bytes)
  if (!detected) throw new Error('The editor did not produce a PNG or JPEG image.')
  if (format && detected !== format) throw new Error('Image data does not match the chosen format.')
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new Error('The image is too large to save.')
  return detected
}

// Writes without ever replacing an existing file: "name (2).png" and so on.
async function writeNew(folder, fileName, bytes) {
  for (let attempt = 1; attempt < 1000; attempt += 1) {
    const path = join(folder, numberedFileName(fileName, attempt))
    try {
      await writeFile(path, bytes, { flag: 'wx' })
      return path
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
  }
  throw new Error('Could not find a free file name.')
}

export async function saveScreenshot({ folder, bytes, format, filePath }) {
  validateImageBytes(bytes, format)
  if (filePath) {
    // Chosen in the native Save dialog, which already asked about replacing.
    await writeFile(filePath, bytes)
    return filePath
  }
  await mkdir(folder, { recursive: true })
  return writeNew(folder, screenshotFileName(format), bytes)
}

// Electron 45 uses the asynchronous ClipboardItem API (writeImage was removed).
export async function copyImageToClipboard(bytes) {
  validateImageBytes(bytes, 'png')
  const image = nativeImage.createFromBuffer(Buffer.from(bytes))
  if (image.isEmpty()) throw new Error('The image could not be read.')
  await clipboard.write([new ClipboardItem({ 'image/png': new Blob([bytes], { type: 'image/png' }) })])
  return image.getSize()
}

// Recent captures (SCR-10): metadata only, stored in user data.
const recentFile = () => join(app.getPath('userData'), 'recent.json')

export async function readRecent() {
  try {
    const list = JSON.parse(await readFile(recentFile(), 'utf8'))
    return Array.isArray(list) ? list.filter((item) => item && typeof item.path === 'string') : []
  } catch {
    return []
  }
}

export async function addRecent(entry) {
  const list = [entry, ...(await readRecent()).filter((item) => item.path !== entry.path)].slice(0, MAX_RECENT)
  const temp = `${recentFile()}.tmp`
  await writeFile(temp, JSON.stringify(list, null, 2), 'utf8')
  await rename(temp, recentFile())
  return list
}

// Only files PhCapture itself saved can be revealed, never an arbitrary path.
export async function showRecentInFolder(path) {
  const known = (await readRecent()).some((item) => item.path === path)
  if (!known) throw new Error('Unknown file.')
  try {
    await stat(path)
  } catch {
    throw new Error('The file was moved or deleted.')
  }
  shell.showItemInFolder(path)
}
