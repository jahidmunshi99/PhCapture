# Phase 3 — Recording MVP status

**Date:** 2026-12-17
**Status:** Implemented. Tested automatically on Linux only. **Not yet platform-verified on Windows or macOS.** The `10-ROADMAP.md` exit gate (30–60 minute recordings on target machines) has not been run.

## Owner decisions this phase builds on

- App licence: **MIT** (`LICENSE`).
- Capture Lab report accepted by the owner (Phase 0).
- FFmpeg: **our own LGPL build**, platform H.264 encoders, never a GPL build (`13-OPEN-SOURCE-LICENSING.md` §2).

## How it works

```
Main window (setup, result)      HUD (always on top)          Hidden recorder window
        │ rec:start                    │ pause/resume/mute/stop       │ getDisplayMedia + getUserMedia
        ▼                              ▼                              │ region crop on a canvas
   src/main/recording/controller.js  ◄──── state ────►                │ Web Audio mix (mic + system)
        │  grants exactly the chosen source to the recorder           │ MediaRecorder, 1 s chunks
        │  ◄──────────────── WebM chunks over IPC ────────────────────┘
        ▼
   user data/recording-sessions/<id>/capture.webm  (+ session.json)
        │ on Stop
        ▼
   FFmpeg → MP4 (H.264 + AAC) → save folder, never replacing a file → Recordings library
```

- **One clock for sync (AUD-06):** video and all audio go into one `MediaStream` and one `MediaRecorder`. Microphone and system audio are mixed into a single track with Web Audio.
- **No throttling:** the recorder is a hidden window with `backgroundThrottling: false`, so hiding PhCapture during recording does not drop frames (feasibility report §2.4).
- **Region recording:** the whole display is captured and the region is cropped on a canvas. The crop is stored as fractions of the display, so it still fits if the capture delivers a different resolution. Sizes are kept even for H.264.
- **Pause/resume:** `MediaRecorder.pause()`/`resume()`. Paused time is left out of the file and of the timer (tested: a 2-second pause is not in the output).
- **Microphone mute (AUD-05):** a gain node set to 0, so muting never stops the recording.
- **Crash safety (REC-10):** data is appended to disk every second. If PhCapture quits unexpectedly, the next launch lists the partial recording under **Recordings › Interrupted recordings** with **Recover** or **Discard**. Quitting normally while recording stops and saves first.
- **Disk space:** recording refuses to start with less than 500 MB free, and stops and saves if free space falls below 200 MB. A write error also stops and saves what was recorded.
- **Device loss:** if the recorded window or display goes away, the recording stops and is saved with a note. If the microphone disconnects, recording continues without it and the result says so.
- **Security:** only the hidden recorder may capture the screen, and only the source the user picked in PhCapture. The main window may use the microphone (for the level meter) but not the camera or the screen. All requests are validated in the main process. The HUD and recorder have their own minimal preload APIs.

## Requirement status

| ID | Feature | Status |
|---|---|---|
| REC-01 | Full-display recording | Implemented, Linux-tested (native resolution checked) |
| REC-02 | Window recording | Implemented, not tested automatically (needs other app windows) |
| REC-03 | Region recording | Implemented, Linux-tested (output size checked) |
| REC-04 | Start / pause / resume / stop | Implemented, Linux-tested |
| REC-05 | Recording timer | Implemented in the HUD, excludes paused time |
| REC-08 | Default format | MP4 (H.264 + AAC) when FFmpeg is present; WebM with a clear note otherwise |
| REC-09 | Output destination | Uses the save folder from Settings; file names `Recording <date> at <time>.mp4` |
| REC-10 | Crash-safe finalization | Implemented, recovery Linux-tested |
| REC-11 | Recording indicator | HUD with red/amber dot; placed outside a recorded region when there is room |
| AUD-01 | Microphone with device picker and level meter | Implemented; tested with Chromium's fake microphone |
| AUD-02 | System audio | Windows (WASAPI loopback) and macOS 13+ enabled; Linux shown as unavailable. **Not tested on real machines.** |
| AUD-03 | Independent toggles | Implemented |
| AUD-05 | Mute microphone | Implemented, Linux-tested |
| AUD-07 | Device disconnect | Warning shown; recording continues (mic) or stops and saves (screen) |
| REC-06, REC-07 | Frame rate and resolution | Through three presets: Balanced (≤1080p, 30 FPS), High quality (source, 60 FPS), Smaller file (≤720p, 30 FPS) |
| REC-12, AUD-04, AUD-08 | Hotkeys, input gain, separate tracks | Not started (P1/P2) |

## FFmpeg

`src/main/recording/ffmpeg.js` looks for FFmpeg in this order: `PHCAPTURE_FFMPEG` (development and tests), the build shipped in the app (`resources/ffmpeg`), then `vendor/ffmpeg/<platform>-<arch>` in a checkout. A system FFmpeg is never used silently, because its licence is unknown. The encoder is picked from what the build offers: `h264_mf` on Windows, `h264_videotoolbox` on macOS, then `libopenh264`, then `libx264` (development only).

**LGPL build:** `scripts/ffmpeg/build-ffmpeg.sh` builds a minimal LGPL FFmpeg (WebM in, MP4 out, nothing else) from the official source at a pinned release tag. `.github/workflows/ffmpeg.yml` cross-compiles the Windows build on Linux with mingw-w64, builds both macOS builds, and runs `scripts/ffmpeg/smoke-test.mjs` on Windows and macOS. The smoke test refuses a GPL or non-free build, checks the platform encoder, and converts a sample recorder file (`tests/fixtures/sample-vp9-opus.webm`) with the app's own arguments. Each build carries `BUILD-INFO.txt` (version, commit, configure options) and `LICENSE-FFmpeg.md`. electron-builder copies `vendor/ffmpeg/<platform>-<arch>` into the app's `resources/ffmpeg`.

**Verified in CI (2026-12-17):** FFmpeg n9.1 (commit `74e43935`, now pinned). Windows uses `h264_mf` and macOS uses `h264_videotoolbox` (Apple silicon, and Intel under Rosetta). Each build passed the licence check and converted the sample to a 320 × 240 H.264 + AAC MP4.

**Still to do:** download the workflow's builds into `vendor/ffmpeg/` as part of an app packaging workflow (Phase 5 installers), Until a build is bundled, packaged apps save WebM and say so.

## Tests

- Unit: `src/shared/recording.test.js` (request validation, timing, crop maths, FFmpeg arguments and output parsing, platform support), settings migration, HUD and setup/result components.
- End to end on Linux (`tests/e2e/recording.spec.js`, real app, Xvfb): full screen with pause/resume (file checked with FFmpeg for codec, size and length), microphone and mute with Chromium's fake devices, region size, and recovery of an interrupted session.
- Chromium's fake-device flag also replaces the screen with a generated picture, so only the microphone test uses it.

## Known limitations and risks

- **Nothing is verified on Windows or macOS yet.** Needed: system audio on Windows 10/11 and macOS 13, 14.2+ and 15; the HUD staying out of recordings (`setContentProtection`); long-session sync.
- **macOS:** Screen Recording and, for system audio, System Audio Recording permissions are needed. A missing system-audio permission is detected (the track arrives already ended) and reported.
- **Windows system audio** records everything the computer plays, including PhCapture's own sounds.
- **Long recordings:** 10- and 60-minute drift tests (`05-RECORDING-ENGINE.md` §8) have not been run.
- The countdown is fixed at 3 seconds (since 1.1.0: start on a click, or after 3 or 5 seconds). Rename, preview thumbnails and hotkeys are not in this phase.
