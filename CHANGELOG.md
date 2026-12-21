# Changelog

All notable changes to PhCapture. Versions follow [semantic versioning](https://semver.org/).

## Unreleased

### New
- See yourself while recording: with the webcam on, a camera bubble shows your face on the screen in the same place as in the video. It can be turned off in Settings › Recording or in the webcam setup.
- The sidebar shows the app version and its creator, Progive.

### Improved
- Wider sidebar and less padding in the main area, so pages use the window better.

## 0.5.0-beta.1 (2026-12-18, pre-release)

First beta (roadmap Phase 5).

### New
- Camera background: blur, strong blur, eight built-in backgrounds and your own picture. Runs on your computer with an on-device model.
- Global keyboard shortcuts for recording (start/stop, pause/resume) and screenshots (region, full screen), editable in Settings with conflict checks.
- Updates: Settings › Updates checks the official GitHub releases once a day (can be turned off). Windows downloads and installs in the app; macOS opens the download page until builds are signed.
- Recordings library: search, rename, move to the bin, and missing files are marked.
- Export presets: MP4 1080p / 720p / 480p, animated GIF (up to 60 seconds) and audio only (M4A).
- Diagnostic report in Settings › Help, previewed before it is copied or saved, with personal paths hidden.
- Windows (NSIS) and macOS (DMG/ZIP, Apple silicon and Intel) installers with the LGPL FFmpeg included.

### Improved
- Accessibility: automated WCAG 2.1 AA checks on every main page in both themes; filled red buttons now meet contrast in the dark theme.
- The app no longer downloads spell-check dictionaries, so the update check is its only network request.
- Installed size: the app package shrank from 35 MB to 3 MB.

### Fixed
- The recording setup could report "no FFmpeg" when it was asked twice at startup.
- Long recording names no longer disappear on narrow windows in the Recordings list.

### Known issues
- Builds are not code-signed: Windows shows a SmartScreen warning, macOS needs right-click › Open the first time.
- Real-device checks are still pending for system audio, cameras, the background effect's speed, and 30 to 60 minute recordings.

## 0.1.0 (development builds, not released)

Phases 0 to 4: Capture Lab, the app shell, screenshots with an editor, screen recording with microphone and system audio, webcam overlay and drawing while recording.
