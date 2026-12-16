// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createSettingsStore } from './settings-store.js'
import { DEFAULT_SETTINGS } from '@shared/settings.js'

let dir
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'phcapture-settings-'))
})
afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('settings store', () => {
  it('uses defaults when there is no file yet', async () => {
    const store = createSettingsStore(join(dir, 'settings.json'))
    expect(await store.load()).toEqual(DEFAULT_SETTINGS)
  })

  it('uses defaults when the file is corrupt', async () => {
    const file = join(dir, 'settings.json')
    await writeFile(file, '{ not json')
    expect(await createSettingsStore(file).load()).toEqual(DEFAULT_SETTINGS)
  })

  it('saves changes, notifies listeners, and reloads them', async () => {
    const file = join(dir, 'nested', 'settings.json')
    const store = createSettingsStore(file)
    await store.load()
    const seen = []
    store.onChange((s) => seen.push(s.theme))
    await store.update({ theme: 'light' })
    expect(seen).toEqual(['light'])
    expect(JSON.parse(await readFile(file, 'utf8')).theme).toBe('light')
    expect((await createSettingsStore(file).load()).theme).toBe('light')
  })
})
