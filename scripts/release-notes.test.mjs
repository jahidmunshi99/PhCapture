import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DOWNLOADS, builtName, changelogSection, latestDownloadUrl, releaseNotes } from './release-notes.mjs'

const changelog = `# Changelog

## 0.2.0 (unreleased)

### Fixed
- Second.

## 0.1.0 (2026-01-01)

### New
- First.
`

describe('release notes', () => {
  it('takes only the section for the version', () => {
    expect(changelogSection(changelog, '0.2.0')).toBe('### Fixed\n- Second.')
    expect(changelogSection(changelog, '0.1.0')).toBe('### New\n- First.')
    expect(changelogSection(changelog, '0.1')).toBeNull()
  })

  it('adds versioned download links and install help after the changes', () => {
    const notes = releaseNotes(changelog, '0.2.0')
    expect(notes.startsWith('### Fixed')).toBe(true)
    expect(notes).toContain('/releases/download/v0.2.0/PhCapture-0.2.0-win-x64.exe')
    expect(notes).toContain('/releases/download/v0.2.0/PhCapture-0.2.0-mac-arm64.dmg')
    expect(notes).toContain('Open Anyway')
    expect(notes).toContain('Run anyway')
  })

  it('refuses a version without a CHANGELOG section', () => {
    expect(() => releaseNotes(changelog, '9.9.9')).toThrow(/no "## 9.9.9"/)
  })

  it('names files the way electron-builder.yml does', () => {
    const config = readFileSync(join(import.meta.dirname, '..', 'electron-builder.yml'), 'utf8')
    expect(config).toContain('artifactName: ${productName}-${version}-${os}-${arch}.${ext}')
    expect(DOWNLOADS.map((d) => builtName('1.0.0', d))).toEqual([
      'PhCapture-1.0.0-win-x64.exe',
      'PhCapture-1.0.0-mac-arm64.dmg',
      'PhCapture-1.0.0-mac-x64.dmg'
    ])
  })

  it('has a fixed latest link per installer', () => {
    expect(latestDownloadUrl(DOWNLOADS[0])).toBe(
      'https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-Setup-Windows-x64.exe'
    )
  })

  it('the README links to every fixed download name', () => {
    const readme = readFileSync(join(import.meta.dirname, '..', 'README.md'), 'utf8')
    for (const d of DOWNLOADS) expect(readme).toContain(latestDownloadUrl(d))
  })

  it('the real CHANGELOG has notes for the package.json version', () => {
    const root = join(import.meta.dirname, '..')
    const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    expect(changelogSection(readFileSync(join(root, 'CHANGELOG.md'), 'utf8'), version)).toBeTruthy()
  })
})
