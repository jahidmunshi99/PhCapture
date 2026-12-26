# Changelog

All notable changes to PhCapture. Versions follow [semantic versioning](https://semver.org/).

## 1.3.0 (2026-12-26)

PhCapture now starts as a small bar, out of your way.

### Changed
- **PhCapture opens with only the capture bar.** The main window stays closed until you need it. This also applies after updating from an older version. Prefer the main window at the start? Turn off **Start with only the capture bar** in Settings › Capture bar.
- **Settings button on the capture bar,** just left of the close button. It opens the PhCapture window on Home, with every setting.
- The bar's close button now closes the bar only for now; it is back the next time you start PhCapture. On Windows, if the main window is not open either, PhCapture closes. On a Mac it stays in the Dock, and a click on the Dock icon brings the bar back. **Hide capture bar** on Home works the same way.

### Fixed
- Windows 11: parts of the camera picture could show outside the circle of the on-screen camera while recording. The camera is now cut to its shape before it reaches the screen.
- macOS: Settings, Home and Recordings in the menu bar now also work when the main window is closed.

## 1.2.0 (2026-12-23)

A capture bar that is always at hand, and a color picker.

### New
- **Capture bar:** a small bar that stays on top of every app, with buttons for a full-screen, window or region screenshot, screen recording and the color picker. Turn it on with **Show capture bar** on Home or in Settings › Capture bar. Drag it to any corner; it remembers its place, stays when you close the PhCapture window, and is hidden while you capture or record.
- **Color picker:** pick any pixel on the screen from the capture bar or with Alt+Shift+C (⌥⇧C on a Mac). The color code, for example `#33B6EF`, is copied, ready to paste. Windows shows a magnifier; macOS uses its own color sampler. The shortcut can be changed in Settings. If you already use Alt+Shift+C for another PhCapture action, that stays and the new shortcut starts turned off.

### Improved
- Screenshot shortcuts no longer bring the PhCapture window forward first. It appears with the editor after the capture, and stays where it was if you cancel.
- You can take another screenshot while one is open in the editor. If the open one has drawings you have not saved or copied, PhCapture asks you to save them first.

## 1.1.0 (2026-12-22)

You choose when a recording starts.

### New
- After you press Record, the recording bar now waits, and recording starts the moment you press **Start recording** on it. Prefer a timer? Choose **After 3 s** or **After 5 s** under "Start recording" in Settings › Recording or in the recording setup, and it starts by itself. During the countdown, **Start now** skips the rest.
- While the bar is waiting, the Start or stop recording shortcut (Alt+Shift+R by default) starts the recording too.

### Changed
- The automatic 3-second countdown is no longer the default. To get it back, choose **After 3 s**.

### Fixed
- Quitting PhCapture before a recording has started now closes the app instead of only cancelling the recording.
- If the chosen window closes before recording starts, PhCapture says so.

## 1.0.1 (2026-12-21)

Fixes for macOS screen recording and the Capture page.

### Fixed
- macOS: screen recording and screenshots no longer bounce you to Privacy & Security when PhCapture already looks allowed there. This happens after installing a new version, because macOS keeps the old permission for the old copy of the app. PhCapture now checks first and shows an "Allow screen recording" window with a "Fix permission" button (clears the old entry so macOS asks again), "Open System Settings" and "Quit & Reopen". The Screen entry under Permissions in the sidebar opens the same window.
- The Capture page no longer adds empty space at the bottom of the window or a second scroll bar on smaller windows.
- Scrolling past the end of a page with a mouse or trackpad no longer bounces and shows empty space under it (macOS).

### Improved
- A little more breathing room around every page (32 px sides, 28 px top, 32 px bottom).

## 1.0.0 (2026-12-21)

First stable release. Includes everything from 0.5.0-beta.1 plus the changes below.

### New
- See yourself while recording: with the webcam on, a camera bubble shows your face on the screen in the same place as in the video. It can be turned off in Settings › Recording or in the webcam setup.
- The sidebar shows the app version and its creator, Progive.
- New PhCapture logo and app icon on Windows and macOS (a "P" inside capture corners, in the PhNest purple).
- When a new version is out, Settings shows it: an "Update" badge on Settings in the sidebar and a notice at the top of Settings with "What's new" and the update button (Windows downloads and installs in the app; macOS opens the download page until builds are signed).

### Improved
- Wider sidebar and less padding in the main area, so pages use the window better.
- Easier downloads: the README has a download button for Windows and each kind of Mac, and the links always give the newest version. The release notes now include download links and install steps.
- New [INSTALL.md](https://github.com/jahidmunshi99/PhCapture/blob/main/INSTALL.md): step-by-step install for Windows and macOS, permissions, updating, uninstalling and fixes for common problems, with a Bengali section.
- Rewritten README and CONTRIBUTING with screenshots, features, system requirements and the full development setup.

### Fixed
- macOS: the app crashed at launch on other Macs ("Library not loaded: Electron Framework ... different Team IDs"). Ad-hoc signed builds now carry the `com.apple.security.cs.disable-library-validation` entitlement, and the release workflow fails if a macOS build is missing it.

### Known issues
- Builds are still not code-signed. Windows shows "Windows protected your PC" (choose More info › Run anyway). On macOS, open the app once, then allow it in System Settings › Privacy & Security › Open Anyway. See [INSTALL.md](https://github.com/jahidmunshi99/PhCapture/blob/main/INSTALL.md).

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
- macOS: this build crashes at launch on Macs other than the one that built it (fixed in 0.5.0-beta.2).
- Real-device checks are still pending for system audio, cameras, the background effect's speed, and 30 to 60 minute recordings.

## 0.1.0 (development builds, not released)

Phases 0 to 4: Capture Lab, the app shell, screenshots with an editor, screen recording with microphone and system audio, webcam overlay and drawing while recording.
