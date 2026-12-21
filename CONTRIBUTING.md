# Contributing to PhCapture

Thank you for helping! Bug reports, testing on real computers, documentation and code are all welcome.
The detailed guide is [`15-CONTRIBUTING.md`](15-CONTRIBUTING.md); this page has everything you need to start.

## Ways to help without code

- **Test a release** on your Windows PC or Mac and [report what goes wrong](https://github.com/jahidmunshi99/PhCapture/issues/new?template=bug_report.yml).
  Especially useful right now: system sound, cameras, the camera background's speed, and recordings of 30 to 60 minutes.
- **Suggest a feature** with the [feature request form](https://github.com/jahidmunshi99/PhCapture/issues/new?template=feature_request.yml).
- **Improve the docs**, for example [INSTALL.md](INSTALL.md) for your system or language.

## Development setup

You need [Node.js](https://nodejs.org/) 22.12 or newer and Git. Windows, macOS and Linux all work for development.

```bash
git clone https://github.com/jahidmunshi99/PhCapture.git
cd PhCapture
npm ci              # install the exact tested versions
npm run dev         # run the app with live reload
```

Recording needs an FFmpeg program. In development PhCapture looks for it in `vendor/ffmpeg/<platform>-<arch>/`
(for example `vendor/ffmpeg/darwin-arm64/ffmpeg`), or at the path in the `PHCAPTURE_FFMPEG` environment variable.
The installers ship the LGPL build made by [`.github/workflows/ffmpeg.yml`](.github/workflows/ffmpeg.yml); you can
download it from that workflow's artifacts or build it with `scripts/ffmpeg/`. Never use a GPL FFmpeg or `ffmpeg-static`.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app with live reload |
| `npm run lint` | ESLint |
| `npm test` | Unit and component tests (Vitest, React Testing Library) |
| `npm run test:e2e` | Build, then launch the real app with Playwright |
| `npm run package:win` / `npm run package:mac` | Build an installer on that system (output in `dist/`) |
| `npm run notices` | Regenerate `THIRD-PARTY-NOTICES.md` after changing shipped dependencies |

### Project layout

| Folder | Contents |
|---|---|
| `src/main/` | Electron main process: windows, menus, settings, capture, recording, updates, IPC handlers |
| `src/preload/` | The only bridge to the pages (`window.phcapture`), with named calls |
| `src/renderer/` | React interface (Design A), editor, recorder, HUD and overlays; theme tokens |
| `src/shared/` | Code used by both sides: IPC names, settings schema and migrations, presets |
| `tests/e2e/` | Playwright tests that launch the built app |
| `tests/packaged/` | Checks of the packaged app, run by the release workflow |
| `scripts/` | FFmpeg build scripts, licence notices, release notes |
| `docs/` | Phase notes with test results, README images |
| `prototypes/capture-lab/` | Phase 0 capture test app |

## Rules of the project

- The numbered documents (`01-…` to `16-…`) are the source of truth for features, design and architecture. Read the
  ones that touch your change; [`START-HERE.md`](START-HERE.md) lists where to begin.
- Stack: Electron, **React with JavaScript (no TypeScript)**, Vite, Tailwind CSS, FFmpeg (LGPL build only).
  Please don't add frameworks or large dependencies without discussing it in an issue first.
- Security: keep context isolation on and never expose Node.js to the pages; add new abilities as named preload calls.
- Follow the [design system](08-DESIGN-SYSTEM.md): dark theme by default, a full light theme, existing tokens and components.

## Pull requests

1. Keep each pull request small and about one thing, and fill in the template.
2. Run `npm run lint`, `npm test` and `npm run test:e2e` before you open it.
3. Describe the effect on **Windows and macOS** separately, and say plainly what you could not test.
4. Add a line to the `Unreleased` / next version section of [`CHANGELOG.md`](CHANGELOG.md) for anything users will notice.
5. Never commit secrets, signing material or personal recordings.

## Releases (maintainers)

1. Set the new version in `package.json` and write its section in `CHANGELOG.md` (the release notes are made from it).
2. Run the **Release** workflow on `main` with "Create the draft release" ticked (or push a `vX.Y.Z` tag).
3. Check the draft on the Releases page, then **Publish**. Betas are published as **Latest**, so the download buttons
   in the README always point to them. Details: [`12-GITHUB-AND-RELEASES.md`](12-GITHUB-AND-RELEASES.md).

## Security and conduct

Report security problems privately, see [`SECURITY.md`](SECURITY.md). Please follow the [code of conduct](CODE_OF_CONDUCT.md).
