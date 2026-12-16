# Phase 2 — Screenshot MVP status

**Date:** 2026-12-16
**Status:** Implemented. Tested automatically on Linux only. **Not yet platform-verified on Windows or macOS.**

## How it works

- **Capture** (`src/main/capture/`): PhCapture hides its own window for 300 ms, then takes the image with Electron `desktopCapturer` at each display's native pixel size (bounds × scale factor). Window capture asks for the largest display's size so ordinary windows keep full detail.
- **Region** (`src/main/capture/region.js`, `src/renderer/src/region/`): every display is frozen first, then a full-screen overlay opens on each one. The user drags a rectangle, can move it, resize it from 8 handles, nudge it with the arrow keys, and confirm with Enter, double-click or **Capture**. Esc cancels. The crop is taken from the full-quality original, using the overlay's own image-to-window ratio, so mixed-DPI setups crop correctly.
- **Editor** (`src/renderer/src/editor/`): non-destructive. Annotations are objects in image pixels with an undo history of 100 steps. Crop is stored as a rectangle and only applied on export, so it can be changed or removed.
- **Output** (`src/main/capture/files.js`): the editor renders the final image at full resolution. The main process checks the bytes really are PNG or JPEG, never replaces an existing file (`name (2).png`), and records it in `recent.json`. Clipboard uses Electron 45's asynchronous `ClipboardItem` API, because `clipboard.writeImage` no longer exists in Electron 45.

## Requirement status

| ID | Feature | Status |
|---|---|---|
| SCR-01 | Full-screen capture | Implemented, Linux-tested |
| SCR-02 | Window capture | Implemented, not tested automatically (needs other app windows) |
| SCR-03 | Region capture with adjustable edges | Implemented, Linux-tested |
| SCR-05 | Multi-display selection | Implemented (picker appears with 2+ displays), component-tested only |
| SCR-07 | Clipboard copy | Implemented, Linux-tested |
| SCR-08 | Save as PNG or JPEG | Implemented, Linux-tested (PNG); JPEG uses the same path |
| SCR-10 | Capture history | Implemented: last 20 saved files on Home, "Show in folder" |
| EDT-01 | Crop with Free, 1:1, 4:3, 16:9 | Implemented, Linux-tested |
| EDT-03 | Arrow, line, rectangle, ellipse, editable | Implemented: select, move, recolour, resize stroke, delete |
| EDT-04 | Text with size and colour | Implemented |
| EDT-07 | Undo / redo | Implemented, Linux-tested |
| EDT-08 | Export without quality loss | PNG lossless at native size; JPEG quality 0.92 |
| SCR-04, SCR-06, EDT-02, EDT-05, EDT-06 | Repeat region, delay timer, resize, blur, highlight | Not started (P1) |

## Known limitations and risks

- **macOS:** needs Screen Recording permission. Without it, `desktopCapturer` returns empty images and PhCapture shows a message that says where to allow it. The permission is tied to the app signature, so development builds must be re-allowed after each rebuild.
- **macOS full-screen apps and Spaces:** the overlay is set to show on all workspaces, but this has not been tried on a real Mac.
- **Windows:** windows that block capture (DRM, some secure apps) come out black. This is expected.
- **Mixed DPI:** covered by unit tests of the coordinate maths, but not yet checked on a real two-monitor setup with different scaling.
- The 300 ms hide delay is a guess that covers the macOS hide animation. Tune it after real testing.
