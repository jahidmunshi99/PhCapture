# 15 — Contributing

Thank you for considering a contribution to PhCapture.

## Before contributing

- Read `README.md`.
- Read `CODE_OF_CONDUCT.md` when available.
- Review `SECURITY.md` for vulnerability reporting.
- Check existing issues before opening a duplicate.

## Development principles

- Keep changes focused.
- Prefer small pull requests.
- Include tests for logic changes.
- Test native capture changes on the relevant operating system.
- Document platform-specific limitations.
- Keep UI consistent with `08-DESIGN-SYSTEM.md`.
- Avoid adding dependencies without a clear reason.
- Preserve local-first privacy defaults.

## Pull request checklist

- [ ] The change addresses an issue or documented requirement.
- [ ] Code follows existing conventions.
- [ ] Tests added or updated.
- [ ] Lint and build pass.
- [ ] Windows/macOS impact is described.
- [ ] User-facing documentation updated.
- [ ] No secrets, personal recordings or private data included.
- [ ] Third-party license impact reviewed.

## Reporting bugs

Include app version, OS version, steps to reproduce, expected result, actual result and relevant error messages. Remove personal paths and private data from logs before sharing.

## Security issues

Do not publish exploitable vulnerabilities in public issues. Follow the private reporting process documented in `SECURITY.md`.
