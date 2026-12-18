# PhCapture — Project Documentation

> **Working title:** PhCapture  
> **Product:** Open-source screen capture, screenshot, and screen recording suite for Windows and macOS.  
> **Status:** Phase 5 (beta, 0.5.0-beta.1) done in development: screenshots, screen recording, webcam overlay with background effects, drawing while recording, global shortcuts, export presets, in-app updates and Windows/macOS installers. Automated tests run on Windows, macOS and Linux; real-device testing is still to do. The first beta, [0.5.0-beta.1](https://github.com/jahidmunshi99/PhCapture/releases/tag/v0.5.0-beta.1), is out as a pre-release (builds are not code-signed yet). Licence: MIT.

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

## Development

Requirements: Node.js 22.12 or newer.

```bash
npm ci            # install the exact tested versions
npm run dev       # run the app with live reload
npm run lint      # ESLint
npm test          # unit and component tests (Vitest)
npm run test:e2e  # build, then launch the real app with Playwright
```

Code layout follows `12-GITHUB-AND-RELEASES.md` §2:

| Folder | Contents |
|---|---|
| `src/main/` | Electron main process: windows, menu, settings file, IPC handlers |
| `src/preload/` | The only bridge to the page (`window.phcapture`), with named calls |
| `src/renderer/` | React interface (Design A) and theme tokens |
| `src/shared/` | Code used by both sides: IPC names, settings schema and migrations |
| `tests/e2e/` | Launch tests that run the built app |
| `prototypes/capture-lab/` | Phase 0 capture test app (see `docs/phase-0/feasibility-report.md`) |
