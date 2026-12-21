# 08 — Design System

## 1. Brand direction

Working name: **PhCapture**  
Tagline: **Capture. Create. Communicate.**

Personality:
- Professional
- Focused
- Friendly
- Precise
- Lightweight
- Trustworthy

Avoid gamer-style neon overload, excessive gradients, oversized dashboard cards and unnecessary glass effects.

## 2. Color palette

### Dark theme (default)

| Token | Hex | Usage |
|---|---|---|
| `bg-app` | `#0B1220` | Main application background |
| `bg-sidebar` | `#0F172A` | Sidebar / navigation |
| `bg-surface` | `#151F32` | Panels and cards |
| `bg-elevated` | `#1C2940` | Menus and elevated surfaces |
| `border-subtle` | `#26364D` | Dividers and borders |
| `text-primary` | `#F1F5F9` | Main text |
| `text-secondary` | `#A7B4C7` | Secondary text |
| `text-muted` | `#8391A8` | Hints and disabled labels (was `#718096`, changed for contrast) |
| `accent` | `#33B6EF` | Primary brand/action |
| `accent-hover` | `#55C5F4` | Hover state |
| `accent-pressed` | `#159BD5` | Pressed state |
| `success` | `#22C55E` | Success |
| `warning` | `#F59E0B` | Warning |
| `danger` | `#EF4444` | Stop / destructive / error |
| `focus` | `#7DD3FC` | Keyboard focus ring |

### Light theme

| Token | Hex | Usage |
|---|---|---|
| `bg-app` | `#F5F7FA` | Main background |
| `bg-sidebar` | `#FFFFFF` | Sidebar |
| `bg-surface` | `#FFFFFF` | Panels |
| `bg-elevated` | `#FFFFFF` | Menus |
| `border-subtle` | `#E2E8F0` | Borders |
| `text-primary` | `#172033` | Main text |
| `text-secondary` | `#526176` | Secondary text |
| `text-muted` | `#5F6B7A` | Hints (was `#7B8798`, changed for contrast) |
| `accent` | `#0679A8` | Primary action (was `#078FC7`, changed for contrast) |
| `accent-hover` | `#066D97` | Hover |
| `accent-pressed` | `#055A7D` | Pressed state |
| `success` | `#15803D` | Success |
| `warning` | `#B45309` | Warning |
| `danger` | `#DC2626` | Error |

Use semantic tokens in components; do not scatter raw hex values throughout the UI.

## 3. Typography

Recommended:
- Inter for application UI, with system font fallback.
- Use platform system fonts if licensing or rendering simplicity is preferred.
- Clear hierarchy: page title, section title, body, label, helper text.
- Avoid tiny labels and excessive uppercase text.

Suggested scale:
- Page title: 22–26 px, semibold.
- Section title: 15–18 px, semibold.
- Body: 13–14 px.
- Labels: 12–13 px.
- Helper text: 11–12 px, but never below comfortable readability for important instructions.

## 4. Spacing and shape

- Base spacing unit: 4 px.
- Common spacing: 8, 12, 16, 20, 24, 32 px.
- Control height: 36–40 px.
- Compact icon button: 32–36 px.
- Panel radius: 10–14 px.
- Button radius: 8 px.
- Floating toolbar radius: 12 px.
- Borders should be subtle and consistent.

## 5. Components

Create reusable components:
- Primary / secondary / ghost buttons.
- Icon button with tooltip.
- Toggle / checkbox / radio.
- Device selector.
- Audio level meter.
- Source preview tile.
- Webcam preview frame.
- Recording status indicator.
- Settings row.
- Modal / confirmation dialog.
- Toast notification.
- Empty state.
- Error state.
- Progress indicator.
- Keyboard shortcut display.

## 6. Recording status colors

- Recording: danger red, paired with text and icon.
- Paused: warning amber, paired with text.
- Ready: accent blue.
- Completed: success green.
- Permission needed: warning amber.

Never communicate these states by color alone.

## 7. Iconography

Use one consistent icon family such as Lucide. Use recognizable metaphors:
- Monitor for display.
- App window for window capture.
- Crop for region.
- Mic for microphone.
- Volume for system audio.
- Camera for webcam.
- Circle for circular camera crop.
- Pause / stop for recording controls.
- Scissors for crop/edit where appropriate.

Do not use emoji as production interface icons.

## 8. Logo and app icon

Create an original geometric mark combining a capture frame and a small recording dot or lens. It must remain legible at 16×16, 32×32, 128×128 and store-icon sizes. Provide monochrome and full-color variants. Avoid resembling FastStone, OBS or other existing product marks.

**Chosen logo (option A "Viewfinder", approved by the owner on 2026-12-21):** a white "P" inside four capture corners with a small recording dot, on a rounded purple tile. Colours follow the owner's PhNest app: tile gradient `#2E1247` → `#5B1F7E` (top left to bottom right), corners and dot lavender `#C9A5F0`, letter white. The logo keeps these brand colours in both themes; the app's own interface accent is unchanged.

| File | Use |
|---|---|
| `assets/brand/phcapture-icon.svg` | App icon source (no name) |
| `assets/brand/phcapture-logo.svg` | Logo with the name "PhCapture", for the README and website |
| `assets/brand/phcapture-mark-mono.svg` | One-colour mark (`currentColor`) |
| `build/icon.ico`, `build/icon-mac.png`, `build/icon.png` | Windows, macOS (inset to Apple's icon grid) and Linux icons, made by `node scripts/brand-icons.mjs` |
| `src/renderer/src/components/Logo.jsx` | The same icon in the sidebar |

## 9. Implementation notes (Phase 1, 2026-12-16)

Tokens live in `src/renderer/src/theme/tokens.css` as CSS variables, switched with `data-theme` on `<html>`, and are exposed to Tailwind as `bg-surface`, `text-secondary`, `border-subtle` and so on.

Changes made to the light theme so it works and meets WCAG AA:

| Token | Documented | Used | Reason |
|---|---|---|---|
| `bg-elevated` (light) | `#FFFFFF` | `#EEF2F7` | White on white cards made hover and selected states invisible. |
| `text-muted` (light) | `#7B8798` | `#5F6B7A` | `#7B8798` is 3.4:1 on the app background; `#5F6B7A` is 5.1:1. |
| `focus` (light) | not listed | `#0369A1` | Needed for a visible keyboard focus ring. |

Approved by the project owner on 2026-12-16 and now part of the tables in §2:

| Token | Before | Now | Contrast now |
|---|---|---|---|
| Dark `text-muted` | `#718096` (4.1:1 on surface) | `#8391A8` | 5.2:1 on `bg-surface`, 5.9:1 on `bg-app` |
| Light `accent` | `#078FC7` (3.6:1 with white text) | `#0679A8` | 4.9:1 with white text |
| Light `accent-hover` / `accent-pressed` | `#087EAE` / — | `#066D97` / `#055A7D` | 5.8:1 / 7.6:1 with white text |

### Phase 5 addition (2026-12-17)

| Token | Value | Reason |
|---|---|---|
| `record` (both themes) | `#DC2626` | Filled red buttons (Record, Stop and save) have white text. On `#EF4444` that is 3.8:1, below WCAG AA; `#DC2626` is 4.8:1. |
| `danger` (dark) | `#F87171` (documented `#EF4444`) | Red text such as "Denied" in the permissions panel: `#EF4444` is 4.4:1 on surfaces, below AA for small text; `#F87171` is 6.0:1 (5.3:1 on elevated). Found by the automated check on Windows, where the camera permission was denied. |
