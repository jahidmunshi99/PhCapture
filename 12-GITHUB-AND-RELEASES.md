# 12 — GitHub Repository and Releases

## 1. Repository

Suggested repository name: `phcapture`

Suggested description:
> Open-source desktop screen capture and recording app for Windows and macOS, with microphone/system audio, webcam overlay and screenshot annotation.

Suggested topics:
`screen-recorder`, `screen-capture`, `screenshot`, `electron`, `react`, `windows`, `macos`, `open-source`, `ffmpeg`

## 2. Repository structure

```text
phcapture/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── CHANGELOG.md
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── design/
│   ├── platform/
│   └── user-guide/
├── src/
│   ├── main/
│   ├── preload/
│   ├── renderer/
│   ├── capture-core/
│   ├── platform/
│   │   ├── windows/
│   │   └── macos/
│   ├── media/
│   ├── editor/
│   └── shared/
├── tests/
├── scripts/
├── assets/
└── .github/
    ├── ISSUE_TEMPLATE/
    ├── workflows/
    └── PULL_REQUEST_TEMPLATE.md
```

This is a target structure, not a requirement to create empty folders immediately.

## 3. Branching

- `main`: always releasable.
- `develop`: optional integration branch if the team needs it.
- `feature/<short-name>`: feature work.
- `fix/<short-name>`: bug fixes.
- `release/<version>`: stabilization, if needed.

For a solo project, a simpler trunk-based workflow is acceptable: short-lived branches and pull requests into `main`.

## 4. Commit convention

Use clear conventional commits:
- `feat: add region screenshot capture`
- `fix: handle missing microphone`
- `docs: explain macOS permissions`
- `test: cover recording state transitions`
- `refactor: isolate platform capture adapter`
- `build: update release workflow`

## 5. GitHub Actions

Recommended workflow stages:
1. Install dependencies from lockfile.
2. Lint and format checks.
3. Unit tests.
4. Build renderer and desktop app.
5. Package Windows artifact on Windows runner.
6. Package macOS artifact on macOS runner.
7. Upload build artifacts for inspection.
8. Publish release only from an approved tag/workflow.

Do not assume a single operating-system runner can correctly produce all platform installers. Build on the target OS where required.

## 6. Release naming

Use semantic versions:
- `v0.1.0-alpha.1`
- `v0.5.0-beta.1`
- `v1.0.0`

Release notes should include:
- New features.
- Improvements.
- Bug fixes.
- Known issues.
- OS compatibility.
- Checksums.
- Installation instructions.
- Upgrade notes.

**How PhCapture releases are made (since 0.5.0-beta.2):**
- `scripts/release-notes.mjs` writes the notes from the version's `CHANGELOG.md` section, then adds download links,
  install steps for the unsigned builds, update notes and a checksum note. A missing CHANGELOG section stops the release.
- Each release also carries copies of the three installers under fixed names without the version:
  `PhCapture-Setup-Windows-x64.exe`, `PhCapture-macOS-Apple-Silicon.dmg`, `PhCapture-macOS-Intel.dmg`.
  The README and `INSTALL.md` link to `releases/latest/download/<name>`, so their buttons always give the newest version.
- GitHub's "latest release" skips pre-releases, so until 1.0 betas are published as **Latest** (not pre-release).
  The version and title still say beta. The in-app updater is not affected: beta builds follow beta versions either way.

## 7. Distribution formats

Choose and test appropriate packages:
- Windows: installer and/or portable build.
- macOS: signed/notarized DMG or ZIP containing the app bundle.

Document whether a build is signed. Never imply a build is signed or notarized when it is not.

## 8. Signing secrets

Store signing credentials in GitHub Actions secrets or a secure signing service. Restrict who can trigger release workflows. Never commit certificates, private keys, Apple credentials or tokens.

## 9. Auto-update

Treat auto-update as a later feature. First establish secure, signed releases and a reliable manual update path. If auto-update is added, verify artifact signatures and use a trusted release channel. Provide a way to disable update checks.

**Phase 5 decision (2026-12-17, owner request):** updates were added before signing. They use only this repository's GitHub releases, download nothing without a click, can be turned off, and verify the SHA-512 from the release feed. Windows installs in the app; macOS opens the release page until builds are signed and notarised. Once signing exists (Phase 6), set `publisherName` for Windows and switch macOS to in-app updates. Releases are built by `.github/workflows/release.yml` as drafts with `SHA256SUMS.txt`.

## 10. Project health files

Create:
- `LICENSE`
- `CONTRIBUTING.md`
- `CODE_OF_CONDUCT.md`
- `SECURITY.md`
- `CHANGELOG.md`
- Bug report template
- Feature request template
- Pull request template
- GitHub Discussions guidelines, if enabled
