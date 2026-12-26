# 11 — Testing and Quality Assurance

## 1. Test layers

### Unit tests
- Recording state machine.
- Settings validation and migrations.
- Filename generation.
- Capability mapping.
- Export profile validation.
- Annotation geometry and coordinate transforms.

### UI tests
- Home navigation.
- Recorder setup.
- Device selection.
- Permission error states.
- Screenshot editor interactions.
- Theme and keyboard navigation.

### Integration tests
- IPC request validation.
- Capture adapter lifecycle.
- FFmpeg process lifecycle.
- Export job progress and failure.
- Temporary-file cleanup.
- Recovery metadata.

### Manual platform tests
Native capture and audio must be tested on actual Windows and macOS environments. Browser-only tests cannot prove system capture works.

## 2. Essential test scenarios

- Capture each display independently.
- Capture a normal application window.
- Select and resize a custom region.
- Record microphone only.
- Record system audio only.
- Record both audio sources.
- Record with webcam overlay.
- On-screen camera while recording: nothing of the camera shows outside the circle (Windows 11 with a real camera, 100% and 150% scaling).
- Record without webcam.
- Pause and resume repeatedly.
- Stop during high CPU usage.
- Disconnect microphone during recording.
- Disconnect camera during recording.
- Change display arrangement.
- Lock/unlock the computer.
- Run out of disk space.
- Deny then grant screen permission.
- Deny then grant microphone permission.
- Revoke permission while app is open.
- Relaunch after interrupted recording.
- Export and play output in at least two independent players.

## 3. Quality criteria

- No silent audio loss.
- No unexplained A/V drift.
- No corrupted output after normal stop.
- No unbounded memory growth.
- No UI freeze during capture or export.
- No recording starts before explicit user confirmation.
- Clear errors for unsupported configurations.
- Screenshot dimensions and crop coordinates are correct at mixed DPI.

## 4. Performance observations

Record test machine details:
- CPU and GPU.
- RAM.
- OS version/build.
- Display resolution and scaling.
- Selected FPS and codec.
- Recording duration.
- Output size.
- CPU/GPU usage.
- Memory use.
- Audio/video sync observations.

Do not publish a universal performance claim from one test machine.

## 5. Bug report template

Include:
- App version.
- OS version.
- Hardware summary.
- Capture mode.
- Audio/camera selections.
- Reproduction steps.
- Expected behavior.
- Actual behavior.
- Error message.
- Whether the issue is repeatable.
- Redacted diagnostic report, if the reporter consents.

Never ask users to upload private recordings unless strictly necessary and explicitly consented to.
