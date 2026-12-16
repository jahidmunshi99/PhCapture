# 09 — Security and Privacy

## 1. Privacy promise

PhCapture should be local-first:
- No account required.
- No automatic cloud upload.
- No recording content analytics.
- No hidden screen or microphone capture.
- No recording starts without a deliberate user action.
- Camera and microphone indicators remain visible in the app.
- Any future telemetry must be opt-in, documented and minimal.

## 2. Permission transparency

Before capture, show the sources that will be recorded:
- Display/window/region.
- Microphone device.
- System audio.
- Camera device.

If a source is unavailable, explain why. Never silently substitute another microphone or camera.

## 3. Electron security

- Enable context isolation.
- Disable Node integration in renderer.
- Use a secure preload bridge with a narrow allowlist.
- Enable sandbox where compatible.
- Apply a strict Content Security Policy.
- Validate IPC payloads and file paths in the main process.
- Prevent arbitrary command execution.
- Avoid loading remote content in privileged windows.
- Keep dependencies updated and audited.
- Do not expose unrestricted shell, process or filesystem APIs to renderer code.

## 4. File handling

- Ask before overwriting.
- Use safe filename generation.
- Validate output directory permissions.
- Detect low disk space before and during long recordings.
- Clean temporary files only when ownership and session status are known.
- Never delete source recordings after export without explicit user approval.
- Avoid writing sensitive file paths into public logs.

## 5. Diagnostics

Diagnostic reports should:
- Be generated only when the user requests them.
- Redact usernames and personal directory paths by default.
- Exclude screenshots, audio and video.
- Include app version, OS version, backend status and non-sensitive error codes.
- Let users preview the report before saving or sharing.

## 6. Updates and supply chain

- Distribute releases through the official GitHub repository.
- Publish checksums for release assets.
- Sign and notarize platform builds where feasible.
- Protect release workflows and signing secrets.
- Use least-privilege GitHub Actions permissions.
- Pin third-party actions to reviewed versions or immutable references.
- Never store signing certificates or tokens in the repository.

## 7. Threat model

Consider:
- Malicious media files opened in preview.
- Malicious or compromised dependencies.
- IPC injection from renderer.
- Unsafe path handling.
- Tampered update artifacts.
- Accidental capture of private information.
- Logs containing private paths.
- A crash leaving temporary media behind.

## 8. User-facing privacy documentation

Publish a concise privacy page explaining:
- What is captured.
- When capture begins and ends.
- Where files are saved.
- Whether any network connection is used.
- What diagnostics contain.
- How to report a security issue.
