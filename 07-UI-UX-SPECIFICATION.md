# 07 — UI/UX Specification

## 1. Visual direction

Create a modern, calm, professional desktop utility. The interface should feel compact and precise, not like a complex streaming control room. Use a dark default theme with a polished light theme.

Design references are conceptual only:
- FastStone Capture: quick-access capture tools and minimal workflow.
- OBS Studio: clear source and recording concepts, not its dense studio layout.
- Modern productivity apps: restrained surfaces, consistent spacing and clear hierarchy.

Do not copy proprietary layouts, icons, names or visual assets.

### Approved direction: Design A, Classic Sidebar (approved 2026-12-16)

The project owner chose **Design A** from three explored directions. Build the main window this way:

- Fixed left sidebar (about 264 px; widened from 232 px on 2026-12-21) with the logo, the four sections in section 2 below, a small permissions status card, and at the very bottom the current version and the creator ("by Progive").
- The main area uses balanced padding (32 px sides, 28 px top, 32 px bottom) and cards up to 1180 px wide. The main area is the positioning context for its content, so hidden form inputs never make the whole window scroll.
- Home shows two equal quick-action cards: **Screenshot** (Full screen, Window, Region buttons) and **Screen Recording** (current mic, system audio and webcam summary, a red **Record** button and **Set up…**).
- A **Recent** list fills the rest of Home, with thumbnail, name, type, size or duration, and date.
- Colors, type, spacing and radii come from `08-DESIGN-SYSTEM.md`.

The design exploration canvas is kept privately by the project owner (Design A, B and C). Directions B (floating toolbar plus compact recorder panel) and C (large studio preview) were not chosen as the main window. The floating quick-capture toolbar below still applies as a separate small tool.

## 2. Main application layout

### Home screen
- Left navigation: Home, Capture, Recordings, Settings.
- Main area: large quick-action tiles for Screenshot and Screen Recording.
- Recent captures / recordings list.
- Small status area for permissions and selected devices.
- Primary action always visually clear.

### Quick capture toolbar
A compact horizontal or vertical floating toolbar:
- Full screen
- Window
- Region
- Scrolling capture (when supported)
- Screen recorder
- Color picker
- Settings / more

Toolbar should be movable, keyboard accessible and dismissible.

Implemented as the **capture bar** (owner request, 2026-12-22): horizontal, 304 × 48, follows the app theme. Since 1.3.0 (owner request, 2026-12-26) PhCapture starts with only the bar, and its Settings button, just left of the close button, opens the main window on Home; an open screenshot with unsaved drawings stays open instead. Setting `showToolbar` (on by default): off starts with the main window and no bar. On macOS it is a panel, so it stays above full-screen apps and a click does not bring PhCapture's other windows forward. The app keeps running while the bar is shown, even with the main window closed; closing the bar lasts until the next start and quits PhCapture when no main window is open (macOS: it stays in the Dock, and the Dock icon brings the bar back). Scrolling capture is not offered yet (SCR-09).

### Color picker
Windows: a frozen picture of each display with a magnifier and the live hex code; click or Enter copies, arrow keys move one pixel, Esc cancels. macOS: the system color sampler, because screen captures there use the display's own color space. A short message confirms the copied code.

### Recorder setup panel
Sections:
1. Capture source: display / window / region.
2. Audio: microphone and system audio.
3. Webcam: device, circular preview and position.
4. Quality: resolution, FPS and output profile.
5. Save location.
6. Start recording button.

Do not overwhelm first-time users. Place advanced options in a collapsible section.

### Recording HUD
- Recording indicator.
- Elapsed time.
- Pause/resume.
- Stop.
- Microphone mute.
- Annotation toggle.
- Webcam toggle if safe to change during capture.

The HUD should stay outside the captured region when possible. Provide a safe positioning option.

### Screenshot editor
- Central canvas.
- Left or top tool strip: crop, pen, arrow, rectangle, ellipse, text, blur, highlight.
- Contextual properties panel.
- Undo / redo.
- Copy, save and export actions.
- Non-destructive editing until export where practical.

### Recording completion
Show:
- Preview thumbnail.
- Duration and resolution.
- File size.
- Open file / open folder.
- Rename.
- Record again.
- Optional export/conversion.

## 3. Key user journeys

### First recording
Home → Record Screen → choose source → choose mic/system audio → optional webcam → Record → recording bar appears → press Start recording on the bar (default), or it starts by itself after 3 or 5 seconds (Settings › Recording or the recording setup) → recording HUD → Stop → finalization → preview/save.

### Quick screenshot
Shortcut or toolbar → choose region/window/display → capture → editor → copy or save.

### Circular webcam
Record setup → enable camera → select device → circular preview → choose corner → adjust size → record → verify circle is composited in final output.

### Permission denied
Feature selection → permission explanation → open system settings guidance → user grants permission → retry → capability refresh.

## 4. Interaction rules

- Primary buttons use action verbs: “Record”, “Capture”, “Stop”, “Save”.
- Destructive actions require confirmation when data may be lost.
- Show progress for finalization and export.
- Disable impossible actions rather than allowing silent failure.
- Use tooltips for icon-only controls.
- Support keyboard navigation and visible focus.
- Provide empty, loading, success and error states.
- Do not use color alone to communicate status.

## 5. Motion

- Short, subtle transitions (roughly 120–200 ms).
- No decorative animation during recording.
- Avoid layout shifts.
- Respect reduced-motion preferences.

## 6. Responsive desktop behavior

The app is desktop-first, not mobile responsive. It must adapt to:
- Small laptop windows.
- Standard 1080p displays.
- 4K and Retina scaling.
- Multi-monitor arrangements.
- OS title bar and menu conventions.

## 7. Accessibility

- Minimum comfortable text size.
- High-contrast interactive states.
- Keyboard shortcuts and focus order.
- Screen-reader labels for controls.
- Tooltips that do not contain the only explanation.
- Color contrast aligned with WCAG 2.2 AA where applicable.
