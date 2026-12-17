# Phase 4 — Webcam and annotations status

**Date:** 2026-12-17
**Status:** Implemented. Tested automatically on Linux (with Chromium's simulated camera). **Not yet verified with real cameras on Windows or macOS.**

## How it works

The hidden recorder window (Phase 3) now composites each frame on a canvas when the webcam or drawing is on, or a region is recorded:

```
screen frame (cropped for a region) → drawings → webcam overlay → MediaRecorder
```

The preview in the setup panel and the recorder use the same drawing code (`src/shared/webcam.js`), so what the user sets up is what ends up in the file.

### Webcam overlay (`src/shared/webcam.js`, `src/renderer/src/components/WebcamSetup.jsx`)

- **Camera picker and live preview (CAM-01, CAM-02):** the camera opens only while the webcam is on in the setup panel, and is released before recording starts so the recorder can open it.
- **True circular mask (CAM-03):** the camera is drawn inside a clip path, not under a circular frame. The e2e test reads pixels from the saved video: the ring is the border colour and the corners of the square outside the circle are untouched.
- **Position (CAM-04, CAM-05):** four corner presets, or drag the overlay in the preview. A dragged position is stored as the centre in fractions of the picture, so it keeps its place at any output size, and is kept inside a 3% safe margin.
- **Size (CAM-06):** 12% to 45% of the picture's shorter side.
- **Border and shadow (CAM-07):** optional border in six colours, soft shadow.
- **Shapes (CAM-08):** circle, rounded square, square.
- **Mirror:** on by default, and it applies to the recording as well (the label says so).
- **Camera problems (CAM-10):** if the camera cannot be opened, the recording goes ahead without it and the result says why. If it disconnects while recording, the same happens.
- **During recording:** the HUD can hide and show the webcam.

### Drawing while recording (`src/shared/annotations.js`, `src/renderer/src/annotate/`)

- The HUD pencil opens a transparent layer over the recorded display with a toolbar: pen, highlighter, arrow, rectangle, ellipse, text, five colours, undo, clear all, and **Done** (ANN-01 to ANN-06). Keys: P, H, A, R, E, T, Ctrl/Cmd+Z, Esc.
- The toolbar can be dragged and collapsed, and only takes focus while drawing mode is on (ANN-07).
- **Done** leaves the drawings on screen and in the video but lets clicks go through to other apps again. Drawings stay through pause and resume until cleared.
- Drawings are sent to the main process, checked (`sanitizeAnnotations`), and passed to the recorder, which draws them into the video itself. The drawing layer asks the system to keep it out of the capture, so drawings are never doubled. They do not depend on the screen capture including our window.
- For a region recording, the region is outlined while drawing, and only drawings inside it appear in the video.
- Drawing is offered for full-screen and region recordings. For a window recording it is off, because the window's position on screen is not known.

### Audio meters (Phase 4 deliverable)

The recorder measures the microphone and system audio about 10 times a second and the HUD shows a meter for each. A muted microphone shows an empty meter.

## Security

- The main window may now use the camera (for the preview) as well as the microphone; the screen can still only be captured by the hidden recorder. On macOS, PhCapture asks for camera access first.
- The drawing layer has its own minimal preload (layout, send drawings, done). All drawings are validated in the main process.

## Tests

- Unit: webcam layout maths, drag-to-centre, camera framing, layout validation, drawing validation, settings v3 migration, the setup panel (webcam layout in the request, blocked camera message, drawing off for windows), and the HUD (meters, drawing and webcam toggles).
- End to end on Linux (`tests/e2e/recording.spec.js`):
  - webcam: records with Chromium's simulated camera and checks pixels of the saved video for the circular ring and untouched corners;
  - drawing: draws a rectangle on the overlay during a real-screen recording and checks the red edge in the last frame of the video.

## Known limitations

- **Not tried with real cameras or on Windows/macOS yet.** Content protection for the drawing layer and the HUD must be checked on Windows 10/11 and macOS 13–15.
- On Linux without a compositor, the transparent drawing layer shows as black while drawing mode is on. Linux is not a target platform.
- Compositing costs CPU/GPU. High quality at 4K and 60 FPS with webcam and drawing has not been measured.
- Text cannot be edited after it is placed (undo and type again).
- Background effects for the camera (CAM-09, P2) are not started.
