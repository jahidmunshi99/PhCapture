# 10 — Development Roadmap

Build in vertical slices. Do not attempt every feature at once.

## Phase 0 — Product and technical validation

Deliverables:
- Confirm project name and repository ownership.
- Verify current Electron, React, Vite and FFmpeg compatibility.
- Prototype display capture on Windows and macOS.
- Prototype microphone capture on both platforms.
- Prototype system audio independently on both platforms.
- Test camera capture and circular compositing.
- Decide native backend strategy.
- Review licensing and packaging implications.

**Exit gate:** a short technical report demonstrates the highest-risk features on real packaged builds.

## Phase 1 — Desktop foundation

Deliverables:
- Electron app shell.
- React interface and design tokens.
- Secure preload bridge.
- Settings persistence.
- Theme switching.
- App menus and window lifecycle.
- CI checks for lint/build/test.

**Exit gate:** app launches reliably on both platforms and passes basic security review.

## Phase 2 — Screenshot MVP

Deliverables:
- Full-screen capture.
- Window capture.
- Region selection.
- Multi-display selection.
- PNG/JPEG export.
- Clipboard copy.
- Basic screenshot editor: crop, arrow, text, shapes, undo/redo.

**Exit gate:** screenshot workflows pass platform QA.

## Phase 3 — Recording MVP

Deliverables:
- Display/window/region recording.
- Start, pause, resume, stop.
- Microphone capture.
- System audio on verified supported configurations.
- MP4 export.
- Recording timer and output folder.
- Basic recovery and error handling.

**Exit gate:** 30–60 minute recordings pass integrity and synchronization tests on target machines.

## Phase 4 — Webcam and annotations

Deliverables:
- Camera selector and preview.
- Circular webcam overlay.
- Position and size controls.
- Optional border.
- Annotation toolbar.
- Audio meters and mute controls.

**Exit gate:** webcam and annotations are composited into the final recording and verified in exported files.

## Phase 5 — Beta quality

Deliverables:
- Global shortcuts.
- Recording library.
- Export presets.
- Improved diagnostics.
- Accessibility pass.
- Performance and disk-space handling.
- Windows/macOS installers.
- Public issue templates and beta release.

**Exit gate:** no known critical data-loss or security issues.

## Phase 6 — Stable 1.0

Deliverables:
- Stable feature matrix.
- Signed/notarized releases where feasible.
- Checksums and release notes.
- User guide and troubleshooting docs.
- License notices and third-party attributions.
- Reproducible release workflow.

## Later possibilities

- Scrolling screenshots.
- OCR and text extraction.
- Cursor spotlight and click effects.
- GIF export.
- Separate microphone/system audio tracks.
- Linux support.
- Optional plugin architecture.
- Optional video trimming and simple timeline.

## Release discipline

A feature is not “done” because it works on the developer's computer. It must pass packaged-build tests on each platform where it is advertised.

## Progress log

- **2026-12-16:** Phase 0 Capture Lab and feasibility report added (`docs/phase-0/feasibility-report.md`). Waiting for Windows and macOS Lab results before the engine decision.
- **2026-12-16:** Phase 1 started in parallel: app shell in Design A, secure preload, versioned settings, dark/light/system theme, menus, window-state restore, single-instance lock, CI on Windows, macOS and Linux. Remaining for the Phase 1 exit gate: CI green on all three systems and a manual launch check of packaged builds on Windows and macOS.
- **2026-12-16:** Phase 2 screenshot MVP implemented (full screen, window, region overlay, editor, copy, save, recent list). See `docs/phase-2/screenshot-mvp.md`. Linux-tested only; Windows and macOS verification pending.
- **2026-12-17:** Owner decisions: MIT licence, Capture Lab report accepted, LGPL FFmpeg build. Phase 3 recording MVP implemented (full screen, window, region; pause/resume; microphone with meter and mute; system audio on Windows and macOS 13+; MP4 via FFmpeg; crash recovery; HUD; Recordings library). See `docs/phase-3/recording-mvp.md`. Linux-tested only; the 30–60 minute exit-gate tests on real machines are still to do, and the LGPL FFmpeg build is not bundled yet.
- **2026-12-17:** Phase 4 implemented: webcam overlay (camera picker, true circular mask, rounded/square shapes, corner presets and drag, size, border, mirror) composited into the video; drawing on the screen while recording (pen, highlighter, arrow, rectangle, ellipse, text, undo, clear); audio meters and webcam toggle in the HUD. See `docs/phase-4/webcam-and-annotations.md`. Linux-tested with simulated devices; real-camera and Windows/macOS checks pending.
- **2026-12-17:** Phase 5 implemented (0.5.0-beta.1): camera background (blur, eight built-in backgrounds, own picture; owner request), global shortcuts, in-app updates from GitHub releases (owner request; Windows installs in the app, macOS opens the download page until signed), Recordings search/rename/bin, export presets (MP4 1080p/720p/480p, GIF, audio), diagnostic report, automated WCAG AA checks, Windows/macOS installers with the LGPL FFmpeg and a draft-release workflow, issue templates and project health files. See `docs/phase-5/beta.md`. Exit gate still needs real-machine checks and the first tagged beta.
- **2026-12-18:** 0.5.0-beta.1 published on GitHub Releases (pre-release).
- **2026-12-21:** 0.5.0-beta.2 prepared (released as 1.0.0 instead): macOS launch-crash fix for ad-hoc signed builds. Docs for users rewritten (README with download buttons, `INSTALL.md` with Windows SmartScreen and macOS Open Anyway steps and a Bengali section, `CONTRIBUTING.md`). Releases now carry fixed-name installers and notes generated from `CHANGELOG.md`, and betas are published as Latest so the download links work.
- **2026-12-21:** Owner decision: release as **1.0.0** (stable) now instead of another beta. Phase 6 items still open: Windows and macOS code signing and notarisation, in-app updates on macOS, and the long real-machine recording tests.
- **2026-12-22:** Capture bar and color picker implemented for 1.2.0 (owner request). Real-machine checks still to do: the bar above full-screen apps on Windows and macOS, and picking a color with the macOS sampler.
- **2026-12-26:** 1.3.0 (owner requests): PhCapture starts with only the capture bar, the bar has a Settings button that opens Home, and the on-screen camera is cut to its shape on a canvas to fix the camera showing outside the circle on Windows 11. Real-machine check still to do: the camera circle on a Windows 11 computer with a real camera.
