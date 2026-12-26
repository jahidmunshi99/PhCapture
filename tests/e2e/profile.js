import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// PhCapture starts with only the capture bar. Tests of the main window start with
// that turned off, so the main window is the first window. Settings that a test
// already saved are kept.
export async function startWithMainWindow(userData, settings = {}) {
  const file = join(userData, 'settings.json')
  if (!existsSync(file)) await writeFile(file, JSON.stringify({ version: 8, showToolbar: false, ...settings }))
}
