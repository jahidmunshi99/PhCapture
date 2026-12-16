# 03 — Technology Stack

## 1. Recommended stack

| Layer | Recommendation | Reason |
|---|---|---|
| Desktop runtime | Electron | Mature cross-platform desktop ecosystem and capture-related APIs. |
| UI | React + JavaScript | Reusable interface; aligns with a JavaScript-first implementation. |
| Build tooling | Vite + Electron integration | Fast development feedback and clear build pipeline. |
| Styling | Tailwind CSS | Consistent utility-based styling and design tokens. |
| Icons | Lucide | Consistent, readable icon family. |
| State | React state plus a small predictable store if needed | Avoid premature state complexity. |
| Native capture | Platform-specific adapters | Required for reliable OS-level capture and audio. |
| Media processing | FFmpeg | Encoding, muxing, format conversion and post-processing. |
| Local metadata | SQLite or a versioned JSON settings file | Local-only settings and recent-file metadata. |
| Tests | Vitest, React Testing Library, Playwright where suitable | UI and logic coverage; native capture also needs manual QA. |
| CI / release | GitHub Actions | Automated validation and release builds. |

## 2. Important engineering decision

Do not make the UI responsible for capture, audio synchronization or encoding. React should communicate with a controlled desktop service layer. The desktop main process and native adapters own privileged operations.

## 3. Capture backend choices

### Preferred long-term approach
Create a small internal `CaptureBackend` interface and implement:
- Windows adapter: Windows Graphics Capture for screen/window capture; WASAPI loopback for system audio; Windows audio APIs for microphone input.
- macOS adapter: ScreenCaptureKit for screen/window capture and supported system audio; CoreAudio/AVFoundation for audio and camera device handling.

The adapters should expose a common internal contract while preserving platform-specific capability flags.

### Electron API role
Electron `desktopCapturer` and display-media APIs may be useful for prototyping and supported paths. They must not be assumed to cover all desired features identically on both platforms. Test packaged builds, not only development mode.

### OBS/libobs alternative
`libobs` is a capable modular capture/encoding engine. Evaluate it if implementing a reliable media pipeline from native APIs becomes too expensive. Before adopting it:
- Review GPL licensing obligations.
- Review binary distribution and plugin compatibility.
- Prototype packaging on both OSes.
- Compare startup time, bundle size, maintenance and UX integration.

Do not embed OBS/libobs merely because OBS is popular; make a documented architecture decision.

## 4. FFmpeg

Use FFmpeg for media operations that are appropriate after or alongside capture:
- Muxing audio and video.
- Transcoding and export presets.
- Thumbnail generation.
- Audio normalization only as an optional user-controlled operation.
- Media probing and validation.

For real-time capture, avoid an architecture that writes huge uncompressed temporary files without limits. Define backpressure, temporary-file cleanup, disk-space checks and failure handling.

**Licensing:** choose and document a specific FFmpeg build configuration. FFmpeg can be built under LGPL or GPL depending on enabled components and configuration. Do not assume every downloadable FFmpeg binary has the same license. Publish notices and source/build information required by the selected configuration.

## 5. Suggested package boundaries

- `app-shell`: window lifecycle, menus, tray/menu bar, shortcuts.
- `renderer`: React UI only.
- `preload-bridge`: narrow, validated IPC interface.
- `capture-core`: orchestration and capability model.
- `platform-windows`: Windows capture and audio adapter.
- `platform-macos`: macOS capture and audio adapter.
- `media-pipeline`: FFmpeg process management and export.
- `image-editor`: screenshot annotation and export.
- `settings`: preferences and migrations.
- `diagnostics`: logs, permission checks and safe diagnostic export.

## 6. Security defaults

- Context isolation enabled.
- Node integration disabled in renderer.
- Sandbox enabled where compatible.
- Strict Content Security Policy.
- Validate all IPC inputs.
- Do not expose arbitrary filesystem or shell access to renderer.
- Do not download or execute arbitrary binaries.
- Pin and audit dependencies.

## 7. Version policy

Do not hard-code old package versions into AI-generated instructions. Before implementation, check current stable versions and compatibility from official release notes. Pin tested versions in the lockfile and update deliberately.
