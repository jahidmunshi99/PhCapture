# 02 — Feature Requirements

Use these IDs in issues, pull requests, test cases and release notes.

Priority labels:
- **P0:** required for a usable first release.
- **P1:** important follow-up.
- **P2:** later enhancement.
- **Platform-dependent:** implementation and availability vary by OS/version.

## A. Screenshot capture

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| SCR-01 | Full-screen capture | P0 | Captures the selected display at its native available resolution. |
| SCR-02 | Active-window capture | P0 | Captures a selected application window without requiring manual cropping. |
| SCR-03 | Rectangular region capture | P0 | User can drag to select a region and adjust its edges before capture. |
| SCR-04 | Repeat last region | P1 | Reuses the previous region when the display layout has not changed. |
| SCR-05 | Multi-display selection | P0 | User can choose a display and see its identity/resolution. |
| SCR-06 | Delay timer | P1 | Supports configurable capture delay and visible countdown. |
| SCR-07 | Clipboard copy | P0 | Copies captured image to clipboard when supported. |
| SCR-08 | Save as | P0 | Saves to a chosen location in PNG or JPEG. |
| SCR-09 | Scrolling capture | P2 | Clearly marked experimental until supported reliably per platform/app. |
| SCR-10 | Capture history | P1 | Shows recent captures and opens their saved location. |

## B. Screen recording

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| REC-01 | Full-display recording | P0 | Records the chosen display. |
| REC-02 | Window recording | P0 | Records a selected window where supported. |
| REC-03 | Region recording | P0 | Records a user-defined rectangle. |
| REC-04 | Start / pause / resume / stop | P0 | State transitions are clear and output is finalized safely. |
| REC-05 | Recording timer | P0 | Shows elapsed time and active/paused state. |
| REC-06 | Configurable frame rate | P1 | Offers tested presets such as 24, 30 and 60 FPS where hardware allows. |
| REC-07 | Resolution options | P1 | Offers source, 1080p and lower output options without upscaling by default. |
| REC-08 | Format selection | P0 | Provides a documented default container/codec combination. |
| REC-09 | Output destination | P0 | User can choose folder and filename pattern. |
| REC-10 | Crash-safe finalization | P0 | App attempts recovery/finalization after an interrupted recording; limitations documented. |
| REC-11 | Recording indicator | P0 | A visible indicator and stop control are available without obstructing the captured area. |
| REC-12 | Hotkeys | P1 | Configurable start/pause/stop shortcuts with conflict detection. |
| REC-13 | Start on click or timer | P1 | The recording bar waits for a click on Start (default), or recording starts by itself after 3 or 5 seconds. |

### Capture bar and color picker

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| TB-01 | Capture bar | P1 | A small bar stays above other apps, can be moved to any display, and returns to the same place. PhCapture starts with only the bar; a setting starts it with the main window instead. |
| TB-02 | Bar actions | P1 | Full screen, window and region screenshots, recording, color picker and a Settings button (left of the close button) that opens the main window on Home work from the bar, also without the main window. |
| TB-03 | Show and hide | P1 | The bar's close button and Home close it until the next start; Home, starting PhCapture again or the macOS Dock icon bring it back. With nothing else open, closing it quits PhCapture (on macOS it stays in the Dock). |
| TB-04 | Not in captures | P0 | The bar is hidden while PhCapture takes a screenshot or records. |
| CLR-01 | Color picker | P1 | Picks any pixel on the screen and copies its sRGB hex code, from the bar or a configurable shortcut. |

## C. Audio

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| AUD-01 | Microphone capture | P0 | User selects an input device and sees a live level meter. |
| AUD-02 | System audio capture | P0 | Available on supported OS versions; otherwise a clear explanation is shown. |
| AUD-03 | Independent toggles | P0 | Microphone and system audio can be enabled independently. |
| AUD-04 | Input gain | P1 | User can adjust microphone level without clipping the meter. |
| AUD-05 | Mute microphone | P1 | User can mute/unmute during recording where the backend supports it. |
| AUD-06 | Audio synchronization | P0 | Audio and video remain acceptably synchronized in defined QA tests. |
| AUD-07 | Device disconnect handling | P0 | App warns if an active device disappears and explains the consequence. |
| AUD-08 | Separate audio tracks | P2 | Optional separate mic/system tracks for post-production. |

## D. Webcam overlay

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| CAM-01 | Webcam selection | P0 | User can choose an available camera and preview it. |
| CAM-02 | Webcam enable/disable | P0 | Camera can be toggled before recording. |
| CAM-03 | Circular crop | P0 | Camera image is clipped to a true circle, not merely placed inside a circular border. |
| CAM-04 | Position presets | P0 | Top-left, top-right, bottom-left and bottom-right presets. |
| CAM-05 | Drag to reposition | P0 | User can move overlay in preview; position is reflected in output. |
| CAM-06 | Size control | P0 | User can resize within safe minimum/maximum limits. |
| CAM-07 | Border style | P1 | User can select border color, width and optional shadow. |
| CAM-08 | Shape options | P1 | Circle, rounded rectangle and square. |
| CAM-09 | Background treatment | P2 | Optional camera background effects only if supported and performant. |
| CAM-10 | Camera unavailable fallback | P0 | Recording continues without webcam if the user chooses; no silent failure. |

## E. Annotation during recording

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| ANN-01 | Pen / freehand | P1 | Draws a visible stroke over the recording composition. |
| ANN-02 | Arrow | P1 | Adds directional arrows. |
| ANN-03 | Rectangle / ellipse | P1 | Draws outline shapes. |
| ANN-04 | Text | P1 | Adds readable text with size and color controls. |
| ANN-05 | Highlighter | P1 | Highlights a selected area. |
| ANN-06 | Undo / clear | P1 | User can undo recent annotation or clear all overlays. |
| ANN-07 | Annotation toolbar | P1 | Toolbar can be moved or collapsed and does not steal focus unexpectedly. |

## F. Screenshot editor

| ID | Feature | Priority | Acceptance criteria |
|---|---|---:|---|
| EDT-01 | Crop | P0 | Crop with aspect-ratio options and freeform mode. |
| EDT-02 | Resize | P1 | Resize with aspect ratio locked by default. |
| EDT-03 | Arrow / line / shape | P0 | Add editable annotation objects before export. |
| EDT-04 | Text | P0 | Add text with font size and color controls. |
| EDT-05 | Blur / pixelate | P1 | Obscure sensitive areas; preview before applying. |
| EDT-06 | Highlight | P1 | Add translucent highlight regions. |
| EDT-07 | Undo / redo | P0 | Undo and redo editing operations. |
| EDT-08 | Export | P0 | Export PNG/JPEG without unexpected quality loss. |

## G. Preferences and usability

- Light and dark themes.
- Global shortcut configuration.
- Default save folder and filename template.
- Start minimized to tray/menu bar (optional).
- Launch at login (opt-in only).
- Language-ready UI; English first.
- Accessibility labels, keyboard navigation and visible focus.
- Clear error messages and diagnostic export with private paths redacted by default.

## H. Definition of done

A feature is not complete merely because a button exists. It must:
1. Work on each OS where it is advertised.
2. Have a loading, success, empty and failure state.
3. Be keyboard accessible where practical.
4. Have automated tests for logic and manual QA for capture behavior.
5. Have user-facing documentation.
6. Have release notes describing limitations.
