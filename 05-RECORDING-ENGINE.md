# 05 — Recording Engine Specification

## 1. Recording modes

- Full display
- Selected application window
- Custom rectangular region
- Optional selected display plus webcam overlay

The UI must clearly show which source will be recorded. If a selected window disappears, pause or stop safely and notify the user.

## 2. Audio pipeline

Audio sources are independent:
1. Microphone input.
2. System / desktop output audio.

Requirements:
- Device picker with friendly device names.
- Live level meter.
- Mute and gain controls where supported.
- Explicit indication when system audio is unavailable.
- Timestamp alignment with video.
- Defined behavior when an input device disconnects.

Avoid promising universal system-audio capture. Platform version, device routing, privacy permission and OS APIs affect availability.

## 3. Webcam composition

The webcam is a visual layer in the final recording:
- Select camera.
- Show preview before recording.
- Crop to circle using a true alpha mask.
- Position presets and drag positioning.
- Adjustable diameter.
- Optional border and subtle shadow.
- Optional rounded-rectangle and square shapes.
- Respect output safe margins.
- Mirror preview optionally; make it clear whether mirroring affects the exported recording.

The webcam overlay must be composited into the recorded output, not merely shown as a floating UI window that may be excluded from capture.

On-screen camera preview (added 2026-12-21): so the user can see their own face while recording, a small always-on-top, click-through, non-focusable window shows the camera from the moment the recording bar appears until the recording stops. It is placed exactly over the spot where the webcam is drawn in the recording, with the same shape, border and mirroring, and is excluded from capture with content protection. Where content protection is not honoured, the composited webcam covers it, so it does not show twice. It follows the HUD's Hide/Show webcam button and can be turned off in Settings › Recording or in the webcam setup (setting `webcamPreview`, on by default). It shows the plain camera; a camera background effect is applied only in the recording. The preview paints the camera on a transparent canvas, cut to its shape, and never puts a `<video>` element in the page: on Windows a visible video can be shown by a separate hardware layer that ignores rounded CSS corners (reported on Windows 11, changed in 1.3.0).

## 4. Annotation composition

Annotation types:
- Freehand pen.
- Arrow.
- Rectangle and ellipse.
- Text.
- Highlighter.
- Spotlight / cursor emphasis (later phase).

Annotation layers should be independent from the underlying capture source. Define undo/redo behavior and whether annotations persist after pause/resume.

## 5. Video and audio profiles

Start with a small set of tested presets rather than exposing every codec parameter.

Suggested UI presets:
- **Balanced:** 1080p, 30 FPS, H.264, AAC, MP4.
- **High quality:** source resolution, up to 60 FPS where supported, H.264 or another tested codec.
- **Smaller file:** 720p, 30 FPS, H.264 with a lower bitrate.
- **Custom:** advanced settings, only after the basic pipeline is stable.

These are product presets, not guarantees. Actual choices depend on the source, device and encoder availability.

## 6. Containers and codecs

Initial default recommendation: MP4 with H.264 video and AAC audio, subject to the selected FFmpeg build and platform encoder support.

Consider MKV as an optional crash-resilient intermediate or user-selectable format only after testing remux/finalization behavior. Explain compatibility differences in the UI.

## 7. Performance requirements

- Avoid blocking the UI thread.
- Prefer hardware encoding when available and verified.
- Provide a software fallback.
- Show a warning when selected settings exceed detected capability.
- Monitor disk space and write errors.
- Use bounded queues and explicit backpressure.
- Avoid unbounded memory buffers.
- Do not upscale by default.
- Handle mixed-DPI and multi-monitor coordinates correctly.

## 8. Recording quality tests

Test:
- 10-minute and 60-minute sessions.
- Audio/video synchronization at start and end.
- Pause/resume synchronization.
- High-motion content.
- Mixed display scaling.
- Multi-monitor capture.
- Camera enabled and disabled.
- Mic only, system only and both.
- Device disconnect during recording.
- Low disk space.
- CPU/GPU pressure.

## 9. Recovery

The app should write session metadata and temporary recording data in a controlled location. On next launch, detect unfinished sessions and offer recovery only when safe. Never overwrite a completed user recording during recovery.
