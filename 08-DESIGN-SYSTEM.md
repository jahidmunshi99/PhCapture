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
| `text-muted` | `#718096` | Hints and disabled labels |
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
| `text-muted` | `#7B8798` | Hints |
| `accent` | `#078FC7` | Primary action |
| `accent-hover` | `#087EAE` | Hover |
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
