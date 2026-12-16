# 01 — Product Specification

## 1. Vision

Build a polished, dependable, open-source desktop utility for capturing screenshots and recording screen activity on Windows and macOS. It should be approachable for everyday users while offering enough control for educators, software demonstrators, content creators, support teams and documentation writers.

The experience should combine:
- The fast screenshot and region-capture workflow associated with FastStone Capture.
- A capable screen-recording workflow.
- Webcam picture-in-picture, including a circular camera frame.
- Microphone and system-audio recording where supported by the operating system.
- Lightweight annotation and screenshot editing.
- Reliable local export without requiring an account or cloud service.

## 2. Target users

- Teachers and trainers creating lessons.
- Developers recording bug reproductions and tutorials.
- Customer-support teams documenting workflows.
- Students recording presentations and classes where permitted.
- Content creators producing short demonstrations.
- Office users who need quick screenshots and annotated images.

## 3. Product positioning

PhCapture is a **screen capture and recording utility**, not a full nonlinear video editor and not a live-streaming studio in its first release. It should make recording, simple composition and export effortless.

## 4. Product principles

- Local-first, private by default.
- Fast launch and minimal friction.
- Clear controls and understandable terminology.
- Accessible keyboard operation.
- No forced account, telemetry or cloud upload.
- Native-feeling behavior on each operating system.
- Honest platform capability indicators.
- Stable recordings are more important than a long list of experimental features.

## 5. Supported operating systems

Initial target:
- Windows 10/11, with exact minimum build requirements validated during implementation.
- macOS versions supported by the chosen capture APIs and current Electron runtime; publish a tested minimum version rather than guessing.

Future possibility:
- Linux, only after Windows and macOS are stable.

## 6. Core product areas

1. Home / quick toolbar
2. Screenshot capture
3. Screen recording
4. Audio source management
5. Webcam overlay
6. Recording annotation tools
7. Screenshot editor
8. Recording library / recent files
9. Export and preferences
10. Updates, help and diagnostics

## 7. Non-goals for version 1

- Live streaming to platforms.
- Cloud storage or user accounts.
- Collaborative editing.
- Full multitrack video editing timeline.
- AI-generated summaries or captions.
- Remote desktop control.
- Mobile applications.
- DRM circumvention or recording protected content.

## 8. Success measures

Measure through opt-in, privacy-preserving project feedback or public issue reports:
- A first-time user can make a basic recording without reading a manual.
- The user can select a display, window or region.
- Microphone and system audio can be configured independently where supported.
- Webcam overlay can be enabled, positioned and styled.
- A recording can be stopped and exported without corruption.
- Screenshot capture and annotation work at common display scaling levels.
- The app explains permission failures clearly.
- Installers and release artifacts are reproducible and documented.

## 9. Product quality priorities

Priority order:
1. Correct capture and audio synchronization.
2. Reliability and crash recovery.
3. Clear permission and device handling.
4. Fast, accessible user experience.
5. Visual polish.
6. Advanced effects and optional enhancements.
