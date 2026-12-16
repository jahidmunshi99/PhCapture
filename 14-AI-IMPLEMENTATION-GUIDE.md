# 14 — AI Coding Agent Implementation Guide

This file is the master instruction for Claude Code, Cursor, ChatGPT coding tools or another AI coding agent.

## 1. Role

Act as a senior desktop application architect and engineer. Build PhCapture according to the documentation in this repository. Do not treat this as a quick UI mockup. The target is a maintainable, secure, cross-platform desktop application.

## 2. Mandatory reading

Before changing files, read:
1. `README.md`
2. `01-PRODUCT-SPEC.md`
3. `02-FEATURE-REQUIREMENTS.md`
4. `03-TECHNOLOGY-STACK.md`
5. `04-SYSTEM-ARCHITECTURE.md`
6. `05-RECORDING-ENGINE.md`
7. `06-PLATFORM-COMPATIBILITY.md`
8. `07-UI-UX-SPECIFICATION.md`
9. `08-DESIGN-SYSTEM.md`
10. `09-SECURITY-AND-PRIVACY.md`
11. `10-ROADMAP.md`
12. `11-TESTING-AND-QA.md`
13. `12-GITHUB-AND-RELEASES.md`
14. `13-OPEN-SOURCE-LICENSING.md`

## 3. Non-negotiable rules

- Do not write the entire application in one giant change.
- Do not claim a feature works until it has been tested on its target OS.
- Do not fake screen, system-audio or webcam capture with placeholder UI.
- Do not use a browser-only recording approach as the final architecture without proving all required platform behaviors.
- Do not expose Node.js or filesystem access directly to the renderer.
- Do not use insecure generic IPC handlers.
- Do not add cloud services, accounts, telemetry or uploads without explicit product-owner approval.
- Do not add paid dependencies without approval.
- Do not copy FastStone Capture or OBS assets, branding or proprietary code.
- Do not change the chosen license without approval.
- Keep JavaScript as the implementation language unless the owner explicitly approves TypeScript.
- Use Tailwind CSS and the documented design tokens.
- Keep the interface clean, professional and consistent.
- Keep the UI responsive to desktop window sizes and display scaling.
- Update documentation when architecture or behavior changes.

## 4. Work process

For each milestone:
1. Read the relevant documentation.
2. Inspect the existing repository.
3. Write a concise implementation plan.
4. Identify platform-specific risks.
5. Implement one vertical slice.
6. Add tests.
7. Run lint, tests and build.
8. Report exactly what passed and what could not be tested.
9. Update relevant documentation.
10. Wait for approval before moving to a major new milestone when requested.

## 5. First task: technical feasibility report

Do not start by implementing every feature. First create a feasibility report that answers:

- Which capture APIs will be used on Windows?
- Which capture APIs will be used on macOS?
- How will microphone audio be captured?
- How will system audio be captured on each OS and supported version?
- How will webcam frames be composited into the final recording?
- How will audio/video timestamps remain synchronized?
- Which parts use Electron APIs, native modules, FFmpeg or other libraries?
- What is the license impact of each dependency?
- What can be tested in CI and what requires physical machines?
- What are the known limitations?

Build small proof-of-concept tests for screen, microphone, system audio and webcam before committing to the final engine.

## 6. Milestone implementation order

Follow `10-ROADMAP.md`:
- Phase 0: feasibility and licensing.
- Phase 1: desktop foundation.
- Phase 2: screenshot MVP.
- Phase 3: recording MVP.
- Phase 4: webcam and annotations.
- Phase 5: beta quality.
- Phase 6: stable release.

Do not skip Phase 0.

## 7. Definition of completion for every task

Every task report must include:
- Files changed.
- Behavior implemented.
- Tests added.
- Commands run and results.
- OS tested.
- Known limitations.
- Follow-up tasks.

If a feature cannot be tested on the current machine, mark it **implemented but not platform-verified**, not complete.

## 8. UI implementation discipline

Before building complex logic, implement the visual shell and reusable components from `07-UI-UX-SPECIFICATION.md` and `08-DESIGN-SYSTEM.md`. Use realistic empty states and clearly labeled prototype states. Never present mock controls as working features.

## 9. Final delivery expectations

A release candidate must include:
- Windows and macOS packaged builds.
- Tested install/uninstall instructions.
- User guide.
- Known limitations.
- License and third-party notices.
- Release notes.
- Checksums.
- CI status.
- Evidence of platform testing.
