import { app } from 'electron'
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { CUSTOM_BACKGROUND_FILE, CUSTOM_BACKGROUND_MAX_BYTES, IMAGE_MIME, imageTypeFromBytes } from '@shared/cameraBackground.js'

// The user's own camera background picture. A copy is kept in user data, so
// moving or deleting the original does not break the setting. Pages never get
// a path: they receive the picture's bytes.

const folder = () => join(app.getPath('userData'), 'camera-backgrounds')

export class BackgroundError extends Error {}

// Checks and copies a picture the user chose. Returns the stored file name.
export async function storeCustomBackground(sourcePath) {
  const info = await stat(sourcePath)
  if (!info.isFile()) throw new BackgroundError('Choose a picture file.')
  if (info.size > CUSTOM_BACKGROUND_MAX_BYTES) throw new BackgroundError('The picture is larger than 15 MB. Choose a smaller one.')
  const bytes = await readFile(sourcePath)
  const type = imageTypeFromBytes(bytes)
  if (!type) throw new BackgroundError('Only PNG, JPEG and WebP pictures can be used.')
  const name = `custom-background.${type}`
  await mkdir(folder(), { recursive: true })
  const temp = join(folder(), `${name}.tmp`)
  await writeFile(temp, bytes)
  await rename(temp, join(folder(), name))
  // Only one custom picture is kept.
  for (const other of ['png', 'jpg', 'webp']) {
    if (other !== type) await rm(join(folder(), `custom-background.${other}`), { force: true })
  }
  return name
}

export async function readCustomBackground(name) {
  if (typeof name !== 'string' || !CUSTOM_BACKGROUND_FILE.test(name)) return null
  try {
    const bytes = await readFile(join(folder(), name))
    const type = imageTypeFromBytes(bytes)
    return type ? { mime: IMAGE_MIME[type], bytes: new Uint8Array(bytes) } : null
  } catch {
    return null
  }
}
