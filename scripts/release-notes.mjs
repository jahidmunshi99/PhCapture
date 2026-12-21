// Release helpers for .github/workflows/release.yml (12-GITHUB-AND-RELEASES.md §6).
//
//   node scripts/release-notes.mjs notes 0.5.0-beta.2   release notes (Markdown) for that version
//   node scripts/release-notes.mjs downloads 0.5.0-beta.2
//       "<built file> <download name>" per line: the release also carries a copy of each
//       installer under a name without the version, so the README's links to
//       releases/latest/download/<name> always give the newest version.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const REPO_URL = 'https://github.com/jahidmunshi99/PhCapture'

// Built names come from electron-builder.yml: ${productName}-${version}-${os}-${arch}.${ext}
export const DOWNLOADS = [
  { label: 'Windows 10 / 11 (64-bit)', os: 'win', arch: 'x64', ext: 'exe', name: 'PhCapture-Setup-Windows-x64.exe' },
  { label: 'macOS, Apple silicon (M1 or newer)', os: 'mac', arch: 'arm64', ext: 'dmg', name: 'PhCapture-macOS-Apple-Silicon.dmg' },
  { label: 'macOS, Intel', os: 'mac', arch: 'x64', ext: 'dmg', name: 'PhCapture-macOS-Intel.dmg' }
]

export function builtName(version, download) {
  return `PhCapture-${version}-${download.os}-${download.arch}.${download.ext}`
}

export function latestDownloadUrl(download) {
  return `${REPO_URL}/releases/latest/download/${download.name}`
}

// The CHANGELOG section for one version, without its heading.
export function changelogSection(changelog, version) {
  const lines = changelog.split(/\r?\n/)
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const start = lines.findIndex((line) => new RegExp(`^## \\[?v?${escaped}\\]?(\\s|$)`).test(line))
  if (start === -1) return null
  let end = lines.findIndex((line, i) => i > start && /^## /.test(line))
  if (end === -1) end = lines.length
  return lines
    .slice(start + 1, end)
    .join('\n')
    .trim()
}

export function releaseNotes(changelog, version) {
  const section = changelogSection(changelog, version)
  if (!section) throw new Error(`CHANGELOG.md has no "## ${version}" section`)
  const tag = `v${version}`
  const rows = DOWNLOADS.map((d) => `| ${d.label} | [${builtName(version, d)}](${REPO_URL}/releases/download/${tag}/${builtName(version, d)}) |`)
  return [
    section,
    '',
    '## Download',
    '',
    '| Your computer | File |',
    '|---|---|',
    ...rows,
    '',
    'Not sure which Mac you have? Apple menu › **About This Mac**: "Chip: Apple M…" means Apple silicon, "Processor: Intel" means Intel.',
    '',
    '## Install',
    '',
    'These builds are free and open source but **not code-signed yet**, so Windows and macOS show a warning the first time. This is expected.',
    '',
    '**Windows:** run the installer. If "Windows protected your PC" appears, choose **More info › Run anyway**.',
    '',
    '**macOS:** open the DMG and drag PhCapture to Applications. Open PhCapture once; when macOS says it cannot verify the app, choose **Done**. Then open **System Settings › Privacy & Security**, scroll down and choose **Open Anyway** next to PhCapture.',
    '',
    `Step-by-step help for each warning, and what to do if something goes wrong: [INSTALL.md](${REPO_URL}/blob/main/INSTALL.md).`,
    '',
    '## Updating',
    '',
    'PhCapture checks for new versions in **Settings › Updates**. Windows installs the update in the app; on macOS it opens this page so you can download the new DMG. Your settings, screenshots and recordings are kept.',
    '',
    '## Checksums',
    '',
    '`SHA256SUMS.txt` lists the SHA-256 of every file. The files named `latest*.yml`, `*.zip` and `*.blockmap` are used by the in-app updater; you do not need them.'
  ].join('\n')
}

function main([command, version]) {
  if (!version) throw new Error('Usage: node scripts/release-notes.mjs <notes|downloads> <version>')
  if (command === 'notes') {
    const changelog = readFileSync(join(import.meta.dirname, '..', 'CHANGELOG.md'), 'utf8')
    process.stdout.write(`${releaseNotes(changelog, version)}\n`)
  } else if (command === 'downloads') {
    for (const d of DOWNLOADS) process.stdout.write(`${builtName(version, d)} ${d.name}\n`)
  } else {
    throw new Error(`Unknown command: ${command}`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2))
