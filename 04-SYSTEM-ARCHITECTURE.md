# 04 — System Architecture

## 1. Architectural goals

- UI and media engine are independent.
- Platform differences are isolated behind adapters.
- All capture state transitions are explicit.
- IPC is narrow, typed by documented schemas (even if code uses JavaScript).
- Media processing is observable and recoverable.
- New OS backends can be added without rewriting the UI.

## 2. Logical architecture

```text
React Renderer
  ├── Home / Capture Toolbar
  ├── Recorder Controls
  ├── Audio & Camera Settings
  ├── Annotation UI
  ├── Screenshot Editor
  └── Preferences
          │
          ▼
Secure Preload Bridge (allowlisted IPC)
          │
          ▼
Electron Main Process
  ├── App & Window Manager
  ├── Permission Manager
  ├── Shortcut Manager
  ├── Recording Orchestrator
  ├── Settings / Recent Files
  └── Diagnostics
          │
          ▼
Capture Core (platform-neutral contract)
  ├── Windows Capture Adapter
  └── macOS Capture Adapter
          │
          ▼
Media Pipeline
  ├── Video Frames
  ├── Microphone Audio
  ├── System Audio
  ├── Webcam Frames
  ├── Overlay / Annotation Composition
  └── Encoder + Muxer (FFmpeg or native path)
          │
          ▼
Local Output Files
```

## 3. Core domain objects

Define and document these concepts before implementation:

- `CaptureSource`: display, window or region.
- `CaptureCapabilities`: supported source types, audio modes, frame rates, codecs and permission state.
- `RecordingProfile`: resolution, FPS, container, video codec, audio codec and quality.
- `AudioSourceConfig`: microphone/system audio selection, gain, mute state.
- `CameraConfig`: selected device, shape, size, position, border and visibility.
- `OverlayConfig`: annotation and webcam composition settings.
- `RecordingSession`: lifecycle state, timestamps, selected sources, output path and diagnostics.
- `ExportJob`: source recording, destination, profile and progress.
- `AppPreferences`: theme, shortcuts, save path and defaults.

Use schema versions for persisted settings. Include migrations when fields change.

## 4. Recording state machine

Allowed states:
- `idle`
- `preparing`
- `ready` (the recording bar waits for Start)
- `countdown`
- `recording`
- `paused`
- `finalizing`
- `completed`
- `failed`
- `recoverable`

Only valid transitions should be allowed. For example, `idle → preparing → ready → recording → paused → recording → finalizing → completed`, or with a timed start `idle → preparing → countdown → recording → …`.

A stop action must not immediately close the output stream. It should finalize encoders, flush buffers, close files, validate output and then report completion.

## 5. IPC design principles

- Expose named operations, not generic method execution.
- Validate every request in the main process.
- Return structured success/error results.
- Send progress events with session identifiers.
- Do not send raw filesystem access to renderer.
- Prevent renderer from selecting arbitrary executable paths.
- Keep camera, microphone and screen permission status separate.

## 6. Data flow

### Recording start
1. User chooses source and profile.
2. UI requests current capabilities.
3. Main process checks permissions and device availability.
4. User confirms the capture source.
5. Capture adapters initialize.
6. Audio/video timestamps are normalized to a shared session clock.
7. Webcam and annotations are composed into the output scene.
8. Encoder starts and recording state becomes active.

### Recording stop
1. Stop is requested.
2. Capture sources stop accepting new frames.
3. Buffers drain.
4. Encoder/muxer finalizes.
5. Output is probed and validated.
6. Session metadata is saved.
7. UI shows file location, duration and next actions.

## 7. Failure handling

Handle at least:
- Permission denied or revoked.
- Display disconnected.
- Window closed during recording.
- Microphone removed.
- Camera removed.
- Disk full or destination unavailable.
- Encoder initialization failure.
- Unsupported codec or hardware encoder.
- App termination during recording.
- FFmpeg process crash or unexpected exit.

Never silently create a video without an audio track when the user explicitly selected audio. Explain the missing source and let the user decide whether to continue.
