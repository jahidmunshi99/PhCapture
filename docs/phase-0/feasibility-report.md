# Phase 0 — Technical Feasibility Report

**Status:** Draft, waiting for Windows and macOS test results from the Capture Lab.
**Date:** 2026-12-16
**Scope:** Answers the questions in `14-AI-IMPLEMENTATION-GUIDE.md` §5 and proposes the recording engine for Phase 1–3.

Nothing in this report is "platform-verified" yet. The Capture Lab (`prototypes/capture-lab/`) was only run on Linux in a cloud container. Windows and macOS results must come from real machines before the engine decision is final.

---

## 1. Current versions (checked 2026-12-16)

| Component | Version | Notes |
|---|---|---|
| Electron | 45.7.0 (Chromium 156) | Requires Node ≥ 22.12 for tooling. |
| electron-vite | 6.0.0 | Supports Vite 6–8. |
| Vite | 8.4.4 | |
| React | 19.3.1 | JavaScript only, no TypeScript. |
| Tailwind CSS | 4.3.5 (`@tailwindcss/vite`) | Design tokens set with `@theme`. |
| Vitest | 5.1.2 | With React Testing Library 16 and jsdom. |
| lucide-react | 1.93.0 | Icon family from `08-DESIGN-SYSTEM.md`. |
| electron-builder | 26.18.0 | Windows NSIS/zip, macOS dmg. |
| FFmpeg | 9.1 is the current release | Not bundled yet (see §6). |

These are pinned in `prototypes/capture-lab/package-lock.json`. Phase 1 should re-check before pinning.

## 2. Answers to the Phase 0 questions

### 2.1 Screen and window capture

| | Windows | macOS |
|---|---|---|
| Recommended path for MVP | Electron `desktopCapturer` + `getDisplayMedia()` through `session.setDisplayMediaRequestHandler` | Same |
| What Chromium uses underneath | Windows Graphics Capture (falls back to DXGI) | ScreenCaptureKit |
| Permission | None for capture; protected/DRM windows appear black | Screen Recording permission, tied to the app's code signature |
| Native fallback if the Lab fails | Node-API addon using Windows Graphics Capture | Node-API addon using ScreenCaptureKit |

**Region recording:** capture the whole display, then crop in the compositor (§2.4). This avoids a separate native region API and keeps one code path. Coordinates must be converted with each display's `scaleFactor` for mixed-DPI setups.

**Learned in the Lab:** asking `desktopCapturer.getSources()` for screens and windows in one call returned **no sources at all** when window listing failed (seen on Linux without a window manager). The Lab now lists each type separately, so a window-listing problem can never hide displays. Keep this in the real app.

### 2.2 Microphone

`getUserMedia({ audio: { deviceId, echoCancellation: false, noiseSuppression: false, autoGainControl: false } })` on both systems. Device names only appear after the first permission grant, so the setup panel must ask once, then list devices. Windows needs the microphone privacy switch on; macOS needs `NSMicrophoneUsageDescription` and the Microphone permission.

### 2.3 System audio

| | Windows 10/11 | macOS 14.2 and later | macOS 13 – 14.1 | macOS 12 and earlier |
|---|---|---|---|---|
| Mechanism | WASAPI loopback, via `audio: 'loopback'` in the display-media handler | CoreAudio Tap API (Electron 39+ default) | ScreenCaptureKit audio | **Not available** without a virtual driver (BlackHole) |
| Extra requirement | None | `NSAudioCaptureUsageDescription` in Info.plist and "System Audio Recording" permission | Screen Recording permission | — |
| Main risk | Captures every app, including PhCapture's own sounds | If the permission is missing, the track starts **ended** and never delivers samples, with no error | Behaviour differs by version | Feature must be shown as unavailable |

Source: [Electron desktopCapturer docs](https://www.electronjs.org/docs/latest/api/desktop-capturer). The Lab checks for exactly the "ended track" symptom and for silent tracks, and asks the tester to play music while recording.

**Learned in the Lab:** Chromium switched on echo cancellation, noise suppression and auto gain for the loopback track by default. Those are for voices and would damage music and video sound, so the Lab turns them off. The real app must do the same.

### 2.4 Webcam composition (circular overlay)

The Lab draws the screen and the camera onto one `<canvas>`. The camera is clipped with a true circular mask (`ctx.clip()` on an arc), then `canvas.captureStream(30)` is recorded. In the Linux run, a frame taken from the saved file shows the circle composited into the video, with the background visible outside the circle, which confirms a real mask rather than a border.

**Risk:** the Lab draws on a timer in the visible UI window. Chromium slows timers in hidden or minimised windows, which would drop frames when the user hides PhCapture during recording. The real app should composite in a dedicated hidden window with `backgroundThrottling: false`, or in a worker with `OffscreenCanvas`, never in the main UI.

### 2.5 Audio/video synchronization

- Record video and all audio as **one MediaStream into one MediaRecorder**, so Chromium timestamps them on a shared clock.
- Mix microphone and system audio into one track with Web Audio (`AudioContext` + `MediaStreamAudioDestinationNode`) for the default MP4. Separate tracks (AUD-08) come later.
- Pause and resume through `MediaRecorder.pause()` / `resume()`.
- Phase 3 must still run the 10- and 60-minute drift tests in `05-RECORDING-ENGINE.md` §8. Nothing so far proves long-session sync.

### 2.6 Encoding and output

1. During recording: MediaRecorder writes WebM (VP9 or VP8 + Opus) **in chunks streamed to a temporary file** through IPC every second. The Lab keeps the whole recording in memory, which is fine for 10 seconds but not for 60 minutes.
2. On stop: FFmpeg converts the WebM to the documented default, MP4 (H.264 + AAC), and probes the result.
3. If the app crashes, the partial WebM is still playable, which gives REC-10 recovery for free.

### 2.7 What uses Electron, native code or FFmpeg

| Area | Electron / Chromium | Native addon | FFmpeg |
|---|---|---|---|
| Screen, window, region capture | ✓ (MVP) | Only if Lab fails | |
| Microphone, webcam | ✓ | | |
| System audio | ✓ (Windows; macOS 13+) | Possible later for macOS 12 | |
| Compositing (webcam, annotations) | ✓ canvas | | |
| Recording during capture | ✓ MediaRecorder | | |
| MP4 export, thumbnails, probing | | | ✓ |
| Global shortcuts, tray, permissions | ✓ | | |

### 2.8 Licence impact

| Dependency | Licence | Impact |
|---|---|---|
| Electron, Chromium | MIT + Chromium licences | Ship `LICENSES.chromium.html` (electron-builder does). |
| React, Vite, Tailwind, lucide-react | MIT / ISC | Notices only. |
| FFmpeg | LGPL 2.1+ or GPL, **depends on the build** | See §6. |
| `ffmpeg-static` npm package | GPL-3.0 build | **Do not use.** It would make the shipped app GPL. |

### 2.9 What CI can test and what needs real machines

| Check | GitHub Actions | Real Windows / Mac |
|---|---|---|
| Unit and component tests, build | ✓ | |
| Windows and macOS packages build | ✓ (`.github/workflows/capture-lab.yml`) | |
| Screen capture, permissions | | ✓ |
| Microphone, webcam | | ✓ |
| System audio | | ✓ (needs a real audio device) |
| Long-session sync, CPU, memory | | ✓ |

## 3. Known limitations so far

- macOS 12 and earlier cannot record system audio without a virtual audio driver.
- macOS ties Screen Recording permission to the code signature. The Lab builds are ad-hoc signed, so permission must be granted again after each new build. Release builds need an Apple Developer ID and notarisation (Phase 6).
- Unsigned builds show warnings: Windows SmartScreen ("More info › Run anyway") and macOS Gatekeeper (right-click › Open).
- Protected video (Netflix and similar DRM content) records as black. This is expected and must not be worked around (`01-PRODUCT-SPEC.md` §7).
- Windows system audio includes PhCapture's own sounds. Recording-start sounds must be off by default.

## 4. Evidence collected so far

Run on Linux (cloud container, Xvfb), Electron 45.7.0, packaged-style build loaded from `out/`:

| Test | Result | What it proves |
|---|---|---|
| 24 unit/component tests | Pass | Filename safety, audio level maths, overlay geometry, report, UI navigation |
| Renderer isolation | `require` and `process` are undefined in the page; only 6 named `window.lab` calls exist | Secure preload works |
| Screen capture, real display | Pass, 1024×820 VP9 WebM saved and played back | The display-media handler and MediaRecorder path work end to end |
| Microphone, webcam, system audio | Pass with Chromium's fake devices only | The UI flow and file saving work. **Says nothing about real devices.** |
| Circular webcam in the saved file | Confirmed from a frame extracted with FFmpeg | The circle is a real mask inside the video file |
| Linux package (`electron-builder --linux dir`) | Builds | Packaging configuration is valid |

**Still needed from Windows 10/11 and macOS (Apple Silicon, and Intel if supported):** the Lab report JSON from each machine.

## 5. Proposed engine decision (to confirm after Lab results)

Use the **Electron/Chromium capture path for the MVP** (Phases 2–4), with FFmpeg for MP4 export, behind the `CaptureBackend` interface from `03-TECHNOLOGY-STACK.md` so a native adapter can replace one platform later without touching the UI.

Switch a platform to a native adapter only if its Lab results show a failure that Chromium cannot fix (for example, no system audio on a supported macOS version, or window capture failing on Windows).

## 6. FFmpeg decision needed before Phase 3

To keep PhCapture's own licence permissive (MIT or Apache-2.0, `13-OPEN-SOURCE-LICENSING.md`):

- Build FFmpeg ourselves in CI with an **LGPL configuration** (no `--enable-gpl`, so no libx264).
- Encode H.264 with the platform encoders, which LGPL builds can use: `h264_mf` (Media Foundation) on Windows, `h264_videotoolbox` on macOS. Use OpenH264 (BSD) as the software fallback. AAC uses FFmpeg's own LGPL encoder.
- Run FFmpeg as a separate process, record its exact version and `configure` flags, and ship the LGPL text and source offer.

This needs the project owner's approval because it fixes the licence path for the whole app.

## 7. Next steps

1. Project owner runs the Capture Lab on Windows and macOS and sends the reports.
2. Update §4 and §5 with those results and mark each feature verified or platform-limited.
3. Approve the FFmpeg approach in §6 and the app licence (MIT recommended).
4. Start Phase 1 (app shell in Design A, secure preload, settings, themes, CI).
