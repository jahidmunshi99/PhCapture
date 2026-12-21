# Phase 5 — Beta status

**Date:** 2026-12-17
**Version:** 0.5.0-beta.1, released as a pre-release on 2026-12-18 (the macOS launch crash is fixed in 1.0.0)
**Status:** Implemented and tested automatically. Real-machine checks on Windows and macOS are still to do (listed at the end).

## What was added

### Camera background (CAM-09, requested by the owner)

`src/shared/cameraBackground.js`, `src/renderer/src/lib/cameraEffects.js`, `src/renderer/src/components/CameraBackgroundPicker.jsx`

- Choices: **None**, **Blur**, **Strong blur**, eight built-in backgrounds (**Midnight, Ocean, Sunset, Forest, Aurora, City lights, Studio, Soft light**) and **your own picture** (PNG, JPEG or WebP up to 15 MB).
- Built-in backgrounds are painted in code, so they are sharp at any size and need no image files or licences.
- An on-device model (MediaPipe Selfie Segmenter, Apache 2.0, 250 KB) finds the person in each camera frame. Nothing leaves the computer: the model and its runtime are local files, served only through the `phcapture-asset://` scheme (`src/main/asset-protocol.js`), which can read exactly three files.
- The setup preview and the recorder use the same code, so the preview matches the video.
- The user's picture is checked by its content (not its name), copied into user data, and sent to pages as bytes; pages never see a file path.
- The model needs WebGL. Without graphics acceleration the effect cannot start; the recording then keeps the plain camera and says why (CAM-10 style, never silent).
- Cost: one 256 × 256 model pass per frame, at most about 30 a second. To be measured on real machines.

### Global keyboard shortcuts (REC-12)

`src/shared/shortcuts.js`, `src/main/shortcuts.js`, `src/renderer/src/components/ShortcutsCard.jsx`

| Action | Default (Windows) | Default (macOS) |
|---|---|---|
| Start or stop recording | Alt+Shift+R | ⌥⇧R |
| Pause or resume recording | Alt+Shift+P | ⌥⇧P |
| Screenshot of a region | Alt+Shift+S | ⌥⇧S |
| Screenshot of the full screen | Alt+Shift+F | ⌥⇧F |

- Change a shortcut in **Settings › Keyboard shortcuts**: click it, press the new keys. Esc cancels; ✕ turns one off; **Restore defaults** resets all.
- A combination used by another PhCapture action is refused; a plain letter (or Shift + letter) is refused so typing is never taken over.
- If another app already owns a combination, the system refuses it and Settings says so.
- While a shortcut is being changed, all shortcuts are paused so the keys reach the field.
- Start recording from the shortcut records the display under the mouse pointer with the saved choices.

### Updates (owner request; 12-GITHUB-AND-RELEASES.md §9)

`src/main/updates.js`, `src/shared/updates.js`, `src/renderer/src/components/UpdatesCard.jsx`

- **Settings › Updates**: "Check for updates automatically" (on by default; once a day at launch) and **Check now**. Turning it off stops all automatic network requests.
- Source: the official GitHub releases of this repository only (`publish` in `electron-builder.yml`). Beta builds also see beta releases.
- Nothing downloads until the user presses **Download update**.
- **Windows:** downloads, checks the SHA-512 from the release feed, then **Restart and update** installs it. Refused while recording.
- **macOS:** shows the new version and opens the release page to download it. macOS only updates signed apps in place; this switches to in-app updates once builds are signed and notarised (Phase 6).
- Development builds do not check (Settings says so).
- **Deviation from the document, approved by the owner's request:** the document puts auto-update after signed releases. Until signing exists, Windows updates are verified by checksum over HTTPS from GitHub, not by a code signature.

### Recordings library and export presets

`src/main/recording/library.js`, `src/shared/exportPresets.js`, `src/renderer/src/pages/RecordingsPage.jsx`

- Search, rename (name checked for Windows and macOS rules; never overwrites), **move to the bin** (the system Recycle Bin/Bin, so it can be restored), and files that were moved or deleted are marked **Missing** with **Remove from list**.
- Export presets, saved next to the original as a new file:

| Preset | Output |
|---|---|
| MP4 · 1080p | H.264 8 Mbps, never upscaled |
| MP4 · 720p | H.264 3.5 Mbps |
| MP4 · 480p | H.264 1.2 Mbps, for email and chat |
| Animated GIF | 12 fps, up to 800 px wide, clips up to 60 s, own colour palette |
| Audio only | M4A (AAC 160 kbps) |

- The LGPL FFmpeg build gained the GIF encoder, muxer and palette filters (all LGPL).

### Diagnostics

`src/shared/diagnostics.js`, `src/main/diagnostics.js`, `src/renderer/src/components/DiagnosticsCard.jsx`

- **Settings › Help › Create report…** shows the whole report first; then **Copy** or **Save as…**. Nothing is sent.
- Contents: app and system versions, displays, permissions, FFmpeg and encoder, camera-effect graphics support, non-sensitive settings, shortcut status, update status, library counts, the last 50 warnings and errors.
- The user name and home folder are replaced with `<user>` and `~`; no pictures, sound or video; the save folder is reported only as "default" or "custom".
- Only the report the user saw can be copied or saved (the main process keeps it).

### Accessibility pass

- `tests/e2e/accessibility.spec.js` runs axe-core (WCAG 2.1 A and AA rules) on Home, Capture (with the webcam set-up open), Recordings and Settings, in the dark and light themes. All pass.
- Fixed: white text on the dark theme's red (Record, Stop and save) was 3.8:1; a new `record` token (#DC2626) makes it 4.8:1. Selected chips in the light theme now use primary text. Shortcut fields' names include the visible keys.
- Not automated yet: full keyboard-only and screen-reader passes on Windows (Narrator/NVDA) and macOS (VoiceOver).

### Installers and release workflow

`.github/workflows/release.yml`, `tests/packaged/smoke.mjs`, `electron-builder.yml`

- Builds the LGPL FFmpeg, then the **Windows NSIS installer (x64)** and **macOS DMG and ZIP (Apple silicon and Intel)** with FFmpeg inside.
- Each packaged app is started and checked: bundled FFmpeg found with the platform encoder and GIF support, camera-effect files present, update configuration present.
- On a `vX.Y.Z` or `vX.Y.Z-beta.N` tag that matches `package.json` (or Run workflow on `main` with **Create the draft release** ticked), a **draft** GitHub release is created with all files and `SHA256SUMS.txt`. A maintainer adds notes and publishes it by hand.
- Builds are **not code-signed**: Windows shows a SmartScreen warning; macOS needs right-click › Open the first time. Signing is Phase 6.
- Only `electron-updater` ships in `node_modules`; React and the icons are bundled by Vite. `app.asar` went from 35 MB to 3 MB.

### Project health files

`SECURITY.md`, `CODE_OF_CONDUCT.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `THIRD-PARTY-NOTICES.md` (generated by `npm run notices`, opened from Settings › About), issue forms for bugs and features, and a pull request template.

### Other fixes found during this phase

- The app downloaded spell-check dictionaries from Google in its helper windows. Spell checking is now off everywhere, so the update check is the only network request.
- Two FFmpeg lookups at the same time could make the second report "no FFmpeg".
- On narrow windows the Recordings list could hide file names; details now sit under the name.

## Tests

- Unit: 119 tests (Vitest), including shortcuts, camera backgrounds, updates, export presets, names, diagnostics and settings v4.
- End-to-end (Playwright, Linux with a virtual display): camera background replaced in a real recording (the model runs; the fake camera has no person, so the whole circle must be the Sunset colour), shortcuts registered and changed, update found from a local test feed, library rename/export (480p MP4 and GIF read back with FFmpeg)/bin, diagnostic report without the home path, accessibility in both themes, plus all earlier tests.
- Packaged app check on Linux here; on Windows and macOS in the release workflow.
- The background effect was also checked by eye with a portrait as a fake camera (`/mnt/project-files/phase-5/`).

## Still to check on real machines

- Background effect quality and speed with real cameras and people, on typical Windows laptops and Macs.
- Global shortcuts on Windows and macOS (macOS may ask for Accessibility permission for some combinations).
- Installing from the NSIS installer and the DMG; the first update from one beta to the next on Windows.
- System audio, 30 to 60 minute recordings and HUD hidden from capture (carried over from Phases 3 and 4).
- Keyboard-only and screen-reader passes.

## How to make the first beta release

1. Merge the pull request into `main`.
2. Make sure `package.json` says the version to release (now `0.5.0-beta.1`).
3. Either push the tag `v0.5.0-beta.1`, or (no computer needed, also from the GitHub mobile app) open **Actions › Release › Run workflow**, keep the branch on `main`, tick **Create the draft release**, and run it. With Run workflow, GitHub creates the tag when the draft is published.
4. The Release workflow builds and checks the installers and creates a **draft** release. Add notes from `CHANGELOG.md`, then press **Publish**.
