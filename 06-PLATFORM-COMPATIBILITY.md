# 06 — Platform Compatibility

## 1. Principle

Use one shared product interface, but do not pretend the operating systems expose identical capture capabilities. Maintain a capability matrix at runtime and display unavailable options with a useful explanation.

## 2. Windows

Potential native components:
- Windows Graphics Capture for display/window capture.
- WASAPI loopback for system output audio.
- Windows audio capture APIs for microphone.
- Media Foundation or a tested FFmpeg encoder path for encoding.
- Windows camera APIs for webcam discovery and capture.

Implementation checks:
- Validate supported Windows versions and required updates.
- Test multi-monitor and mixed-DPI environments.
- Test protected/secure windows and apps that intentionally block capture.
- Handle device names changing after reconnect.
- Check hardware encoder availability rather than assuming it.
- Ensure packaged application permissions and signing do not break capture.

## 3. macOS

Potential native components:
- ScreenCaptureKit for screen/window capture and supported system audio.
- CoreAudio for audio device handling and supported loopback/tap workflows.
- AVFoundation for camera and microphone access.
- VideoToolbox for hardware-assisted encoding where appropriate.

Implementation checks:
- Screen Recording permission.
- Microphone permission.
- Camera permission.
- System Audio Recording permission and version-specific behavior.
- Required usage-description keys in the app bundle.
- Packaged and signed app behavior, not only development mode.
- Permission revocation while the app is running.
- Multiple displays, display changes and Retina scaling.

Important: Electron's capture documentation notes macOS-specific system-audio requirements, including `NSAudioCaptureUsageDescription` for newer macOS versions, and behavior differences across macOS releases. Test the exact Electron version and packaged app. Do not assume a stream being created means audio samples are actually arriving.

## 4. Permission onboarding

On first use:
1. Explain why the permission is needed.
2. Request access through the supported OS workflow.
3. Detect whether access was granted.
4. If the user must open System Settings, provide a clear step-by-step instruction.
5. Offer a retry action after the user returns.
6. Never repeatedly nag the user after denial.

Keep separate permission states for:
- Screen capture
- Microphone
- Camera
- System audio, where applicable

## 5. Runtime capability model

The backend should report:
- OS name and version.
- Capture source types supported.
- Available displays and windows.
- Audio devices and supported routes.
- Camera devices.
- Available codecs and encoders.
- Permission states.
- Known limitations.

The UI should derive its available controls from this capability report.

## 6. Minimum OS support policy

Do not advertise a minimum OS version until it has been tested in CI or on physical/virtual test machines. Document:
- Minimum supported OS version.
- Recommended OS version.
- Known limitations by OS release.
- Unsupported configurations.
- Workarounds, if any.

## 7. Platform test matrix

At minimum, validate:
- Windows 10 supported build, if retained.
- Current supported Windows 11 builds.
- Current macOS release.
- Previous macOS major release, if claimed as supported.
- Intel Mac only if the project intends to support it.
- Apple Silicon.
- Multi-monitor and high-DPI configurations.

## 8. Linux

Linux is explicitly out of scope for the first stable release. Keep interfaces modular so PipeWire/Wayland/X11 support can be explored later. Do not list Linux as supported until capture, audio, packaging and permissions have been tested.
