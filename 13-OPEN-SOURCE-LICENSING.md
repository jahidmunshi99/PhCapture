# 13 — Open-Source Licensing and Third-Party Notices

## 1. Recommended application license

Consider **MIT** for the PhCapture application code if the project owner wants a permissive license that allows reuse and commercial forks.

Alternative: Apache-2.0 if explicit patent provisions are desired.

The final choice must be made by the project owner before publishing. This document is not legal advice.

**Decision (2026-12-17): the project owner chose MIT.** The licence text is in `LICENSE` at the repository root, and `package.json` declares `"license": "MIT"`.

## 2. FFmpeg compliance

**Decision (2026-12-17): PhCapture ships its own LGPL build of FFmpeg**, built in CI from the official source without `--enable-gpl` or `--enable-nonfree`. H.264 uses the platform encoders (`h264_mf` on Windows, `h264_videotoolbox` on macOS) and AAC uses FFmpeg's own encoder. FFmpeg runs as a separate program, never linked into PhCapture. GPL builds such as the `ffmpeg-static` npm package must not be used. The build script and its exact configure flags are in `scripts/ffmpeg/`.

FFmpeg licensing depends on build configuration and enabled components. Some configurations are LGPL; enabling GPL components changes the applicable obligations. Certain external libraries can add further license requirements.

Before shipping:
- Select an exact FFmpeg build configuration.
- Record FFmpeg version and configuration.
- Review the license of every enabled component.
- Include required license texts and notices.
- Provide corresponding source or source-offer information where required.
- Do not bundle a random prebuilt binary without verifying its provenance and license.
- Reassess compliance whenever codecs or build flags change.

## 3. Native libraries

For every dependency, record:
- Name and version.
- License.
- Source URL.
- Whether it is bundled or dynamically linked.
- Required notices.
- Any redistribution obligations.

## 4. Assets

Use only:
- Original project-created icons and illustrations.
- Assets with compatible redistribution licenses.
- Properly attributed assets where required.
- Fonts whose licenses permit desktop app distribution.

Do not copy FastStone branding, icons, screenshots or proprietary UI assets. Product inspiration does not grant rights to reuse assets or code.

## 5. Third-party notices

Ship a `THIRD-PARTY-NOTICES.md` file and make it accessible from the application’s About screen.

## 6. Contributor terms

Use a Developer Certificate of Origin (DCO) or Contributor License Agreement only after deciding which is appropriate for the project. Keep contribution requirements clear and consistent.

## 7. Release checklist

- [ ] Root application license selected and included.
- [ ] All runtime dependencies inventoried.
- [ ] FFmpeg build and configuration documented.
- [ ] Required license texts bundled.
- [ ] Font and icon licenses verified.
- [ ] No proprietary FastStone assets included.
- [ ] Notices available in repository and packaged app.
- [ ] Release artifacts match documented source/build process.

## 8. Inventory (Phase 5, 2026-12-17)

`THIRD-PARTY-NOTICES.md` lists every shipped package with its licence text; regenerate it with `npm run notices` after dependency changes. It is copied into the installers and opened from Settings › About.

| Component | Licence | How it ships |
|---|---|---|
| Electron / Chromium | MIT / BSD-style and others | The app runtime, with its own notice files |
| FFmpeg (own build, n9.1) | LGPL 2.1+ | Separate program in `resources/ffmpeg` |
| electron-updater and its dependencies | MIT, ISC, BlueOak-1.0.0, Python-2.0 (argparse) | `node_modules` in `app.asar` |
| React, React DOM, scheduler | MIT | Bundled into the pages |
| lucide-react | ISC | Bundled into the pages |
| @mediapipe/tasks-vision | Apache 2.0 | JavaScript bundled into the pages; WASM runtime in `resources/segmentation` |
| MediaPipe Selfie Segmenter model | Apache 2.0 | `resources/segmentation/selfie_segmenter.tflite` |
| axe-core | MPL 2.0 | Tests only, not shipped |

