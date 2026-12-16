# PhCapture Capture Lab (Phase 0)

A small, throwaway test app. It checks the riskiest parts of PhCapture on a real computer before the real app is built:

1. Screen capture (a display and a single window)
2. Microphone with a live level meter
3. System audio (sound playing on the computer)
4. Circular webcam overlay recorded into the video file

Each test records 10 seconds and saves the file to **Videos › PhCapture Lab**. The **Report** page saves a small JSON file with your system details and the results. The report contains no recordings and no personal files.

This is not the PhCapture app. The real app starts in Phase 1 under `src/`.

## Option A: download a ready-made build (easiest)

1. Open the repository on GitHub and click **Actions › Capture Lab**.
2. Open the latest green run and download **capture-lab-windows** or **capture-lab-macos** under *Artifacts*.
3. Unzip it.
   - **Windows:** run the `.exe` installer. If SmartScreen appears, click **More info › Run anyway** (the test build is not signed).
   - **macOS:** open the `.dmg` (`arm64` for Apple Silicon, `x64` for Intel) and drag the app to Applications. The first time, right-click the app and choose **Open**, because the test build is not notarised.
4. On macOS, grant **Screen Recording**, **Microphone**, **Camera** and **System Audio Recording** when asked. After granting Screen Recording, quit the app and open it again.

## Option B: run from source

You need Node.js 22.12 or newer and Git.

```bash
cd prototypes/capture-lab
npm ci          # installs the exact tested versions
npm run dev     # opens the Lab in development mode
```

On macOS, development mode uses your Terminal's permissions, so final results must come from a packaged build:

```bash
npm run package:mac   # creates dist/*.dmg
npm run package:win   # on Windows: creates dist/*.exe and dist/*.zip
```

## Running the tests

1. **Screen capture:** pick a display, click *Start preview*, then *Record 10 seconds*. Repeat with a window.
2. **Microphone:** click *Allow and list microphones*, *Start listening*, then record while speaking.
3. **System audio:** start music or a video first, pick a display, click *Start listening*, then record.
4. **Webcam overlay:** pick a display, allow cameras, choose a corner and size, preview, record, then answer whether the circle looks right.
5. **Report:** click *Save report* and send the JSON file.

## Development

```bash
npm test        # unit and component tests (Vitest)
npm run build   # production build into out/
```

Security settings follow `09-SECURITY-AND-PRIVACY.md`: context isolation, sandboxed renderer, no Node.js in the page, a strict Content Security Policy, and six named IPC calls validated in the main process.
