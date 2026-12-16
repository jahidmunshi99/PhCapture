# PhCapture — Project Documentation

> **Working title:** PhCapture  
> **Product:** Open-source screen capture, screenshot, and screen recording suite for Windows and macOS.  
> **Status:** Product and engineering specification — implementation has not started.

PhCapture aims to combine the quick-capture workflow of FastStone Capture with a modern screen recorder: screen/window/region capture, microphone and system audio, circular webcam overlay, annotations, screenshot editing, and straightforward export.

## Documentation map

| File | Purpose |
|---|---|
| `01-PRODUCT-SPEC.md` | Product vision, users, principles, scope |
| `02-FEATURE-REQUIREMENTS.md` | Functional requirements and acceptance criteria |
| `03-TECHNOLOGY-STACK.md` | Recommended technologies and alternatives |
| `04-SYSTEM-ARCHITECTURE.md` | Application layers, modules, data flow |
| `05-RECORDING-ENGINE.md` | Capture, audio, webcam, compositing and encoding |
| `06-PLATFORM-COMPATIBILITY.md` | Windows/macOS APIs, permissions and limitations |
| `07-UI-UX-SPECIFICATION.md` | Screens, interactions and user journeys |
| `08-DESIGN-SYSTEM.md` | Colors, typography, spacing, components |
| `09-SECURITY-AND-PRIVACY.md` | Privacy, security and data handling |
| `10-ROADMAP.md` | Milestones and release phases |
| `11-TESTING-AND-QA.md` | Test strategy and quality gates |
| `12-GITHUB-AND-RELEASES.md` | Repository, CI, packaging and release process |
| `13-OPEN-SOURCE-LICENSING.md` | License and third-party compliance |
| `14-AI-IMPLEMENTATION-GUIDE.md` | Instructions for AI coding agents |
| `15-CONTRIBUTING.md` | Contributor workflow and project conventions |
| `16-PHCAPTURE-NAME-REVIEW.md` | Preliminary name, brand and trademark-risk review |

## Product principles

1. **Local-first:** recordings and screenshots remain on the user's device unless the user explicitly exports or shares them.
2. **Fast workflow:** capture should be reachable in one or two actions, with configurable global shortcuts.
3. **Predictable output:** show the selected screen, audio sources, output format and destination before recording.
4. **Platform honesty:** clearly explain when an OS permission or version prevents a feature from working.
5. **Modular architecture:** keep UI, recording orchestration, platform capture, media processing and storage separated.
6. **Open-source by design:** publish source, build instructions, licenses, issue templates and release notes.

## Recommended starting stack

- Electron desktop shell
- React with JavaScript (avoid TypeScript for the initial implementation unless the project owner later approves it)
- Vite build tooling
- Tailwind CSS for styling
- Native platform capture adapters for Windows and macOS
- FFmpeg for media processing and export, with a compliant build configuration
- SQLite or a small local JSON settings store for metadata and preferences
- GitHub Actions for CI and release builds

Do not assume Electron's generic desktop capture APIs provide identical system-audio behavior on Windows and macOS. Follow `06-PLATFORM-COMPATIBILITY.md`.

## Important scope note

This is a product specification, not a claim that all features are already implemented. Features must be marked as **planned**, **in development**, **available**, or **platform-limited** in the app and release notes.

## Reference documentation

- Electron desktop capture: https://www.electronjs.org/docs/latest/api/desktop-capturer/
- Electron display-media session handler: https://www.electronjs.org/docs/latest/api/session
- OBS backend design (architecture reference): https://docs.obsproject.com/backend-design
- OBS plugin architecture: https://docs.obsproject.com/plugins
- FFmpeg documentation: https://ffmpeg.org/documentation.html
- Apple ScreenCaptureKit: https://developer.apple.com/documentation/screencapturekit
- Microsoft Windows Graphics Capture: https://learn.microsoft.com/windows/uwp/audio-video-camera/screen-capture
- Microsoft WASAPI: https://learn.microsoft.com/windows/win32/coreaudio/wasapi
- GitHub Actions: https://docs.github.com/actions
"# PhCapture" 
