import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { DEFAULT_SETTINGS, migrateSettings } from '@shared/settings.js'

// Reads and writes settings.json in the app's user-data folder.
export function createSettingsStore(filePath) {
  let settings = { ...DEFAULT_SETTINGS }
  const listeners = new Set()

  async function load() {
    try {
      const text = await readFile(filePath, 'utf8')
      settings = migrateSettings(JSON.parse(text))
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.warn('[settings] could not read settings, using defaults:', error.message)
      }
      settings = { ...DEFAULT_SETTINGS }
    }
    return settings
  }

  // Write to a temporary file, then rename, so a crash never leaves half a file.
  async function save() {
    await mkdir(dirname(filePath), { recursive: true })
    const temp = `${filePath}.tmp`
    await writeFile(temp, JSON.stringify(settings, null, 2), 'utf8')
    await rename(temp, filePath)
  }

  async function update(patch) {
    settings = { ...settings, ...patch }
    await save()
    listeners.forEach((listener) => listener(settings))
    return settings
  }

  return {
    load,
    update,
    get: () => settings,
    onChange: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}
