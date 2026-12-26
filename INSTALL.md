# Installing PhCapture

PhCapture is free. You do not need an account, a licence key or an internet connection to use it.

**Contents:** [Download](#download) · [Windows](#windows) · [macOS](#macos) · [Permissions](#permissions) ·
[Updating](#updating) · [Uninstalling](#uninstalling) · [Problems](#troubleshooting) · [Check your download](#check-your-download) ·
[বাংলা](#bangla)

## Download

| Your computer | Download |
|---|---|
| Windows 10 or 11 (64-bit) | [PhCapture-Setup-Windows-x64.exe](https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-Setup-Windows-x64.exe) |
| Mac with Apple silicon (M1, M2, M3, M4…) | [PhCapture-macOS-Apple-Silicon.dmg](https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-macOS-Apple-Silicon.dmg) |
| Mac with an Intel processor | [PhCapture-macOS-Intel.dmg](https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-macOS-Intel.dmg) |

These links always give the newest version. Older versions and the release notes are on the
[Releases page](https://github.com/jahidmunshi99/PhCapture/releases).

**Which Mac do I have?** Click the Apple menu  › **About This Mac**. "Chip: Apple M1" (or M2, M3, M4) means
Apple silicon. "Processor: … Intel" means Intel.

> **Why do Windows and macOS warn about PhCapture?** Beta builds are not code-signed yet (a signing certificate is a
> paid yearly subscription). The warning means "this app is not from a registered developer", not that a virus was
> found. The installers are built in public by GitHub Actions from this repository's code. Signed builds are planned
> for version 1.0.

## Windows

1. Download **PhCapture-Setup-Windows-x64.exe**.
   - If **Microsoft Edge** says the file "isn't commonly downloaded", click **…** next to it › **Keep** ›
     **Show more** › **Keep anyway**.
2. Open the downloaded file.
3. A blue window may say **"Windows protected your PC"**. Click **More info**, then **Run anyway**.
4. Follow the installer. You can choose the folder; the default is fine.
5. Start PhCapture from the Start menu or the desktop shortcut. It opens as a small bar at the top right of the screen;
   the Settings button (gear) on it opens the full window.

Windows does not ask for screen-recording permission. If you want to use the microphone or the camera, make sure they
are allowed in **Settings › Privacy & security › Microphone / Camera** ("Let desktop apps access…" must be on).

## macOS

1. Download the DMG for your Mac (see [Download](#download)).
2. Open the DMG and drag **PhCapture** onto the **Applications** folder. Then eject the DMG.
3. Open **PhCapture** from Applications (or Launchpad).
4. macOS shows **"PhCapture" Not Opened — Apple could not verify "PhCapture" is free of malware…**
   Click **Done**. Do not click Move to Bin.
5. Open  › **System Settings › Privacy & Security**. Scroll down to **Security**. You will see
   *"PhCapture" was blocked to protect your Mac.* Click **Open Anyway**.
6. Click **Open Anyway** again in the box that appears and enter your Mac password (or use Touch ID).
7. PhCapture opens as a small bar at the top right of the screen; the Settings button (gear) on it opens the full window.
   From now on it opens normally, like any other app.

> On macOS 14 Sonoma and older you can also right-click (or Control-click) PhCapture in Applications, choose
> **Open**, then **Open** again.

## Permissions

PhCapture asks for each permission only when you first use the feature that needs it.

| Permission | Needed for | Windows | macOS |
|---|---|---|---|
| Screen recording | Screenshots and recordings | Not needed | **Screen & System Audio Recording** |
| System audio | Sound from your computer in recordings | Not needed | Included in the permission above (macOS 13 or newer) |
| Microphone | Your voice | Privacy settings | **Microphone** |
| Camera | The webcam bubble | Privacy settings | **Camera** |

**On macOS**, after you allow screen recording, macOS asks you to **quit and reopen** PhCapture. That is normal.
If you clicked "Don't Allow" by mistake: open  › **System Settings › Privacy & Security**, choose the permission,
and turn on **PhCapture**. The Home page in PhCapture shows the state of each permission at the bottom left.

## Updating

PhCapture checks for a new version once a day (you can turn this off in **Settings › Updates**, and **Check now** is
always there).

- **Windows:** click **Download update**, then **Restart and update**. Your settings, screenshots and recordings are kept.
- **macOS:** click **Open download page**, download the new DMG and drag PhCapture into
  Applications again, choosing **Replace**. Until builds are signed, macOS cannot update the app by itself, and you may
  need **Open Anyway** once more.

## Uninstalling

- **Windows:** Settings › Apps › Installed apps › **PhCapture** › **Uninstall**.
- **macOS:** quit PhCapture and drag it from Applications to the Bin.

Your screenshots and recordings stay in your save folder (by default **Videos › PhCapture**). To also remove PhCapture's settings, delete
`%APPDATA%\PhCapture` on Windows or `~/Library/Application Support/PhCapture` on macOS.

## Troubleshooting

**macOS says "PhCapture is damaged and can't be opened".**
This happens with some downloads of unsigned apps. Move PhCapture to Applications, then open **Terminal** and run:

```bash
xattr -dr com.apple.quarantine /Applications/PhCapture.app
```

This removes the "downloaded from the internet" mark from PhCapture only. Then open it again.

**macOS: there is no "Open Anyway" button.** It appears only for about an hour after you tried to open the app. Open
PhCapture once more, click **Done**, then go straight to Privacy & Security.

**PhCapture 0.5.0-beta.1 closes immediately on a Mac.** That version had a bug on Macs other than the build machine.
Download 1.0.0 or newer from the links above.

**macOS keeps sending me to Privacy & Security, but PhCapture is already switched on.**
Until PhCapture is signed with an Apple Developer ID, macOS ties the Screen Recording switch to the exact copy of the app
you allowed. After you install a new version, the switch still looks on, but it belongs to the old copy. PhCapture shows
an **Allow screen recording** window with a **Fix permission** button that clears the old entry. Then switch PhCapture on
in **Screen & System Audio Recording** and choose **Quit & Reopen**. To do it by hand: select PhCapture in that list,
remove it with **−**, add it again with **+** from Applications, then quit and reopen PhCapture. Or run this in
**Terminal** and open PhCapture again:

```bash
tccutil reset ScreenCapture org.phcapture.app
```

**Recordings have no system sound on macOS.** System sound needs macOS 13 or newer and the
**Screen & System Audio Recording** permission. Turn "System audio" on in the recording setup before you start.

**Windows: "Windows protected your PC" has no "Run anyway" button.** Click **More info** first. If your computer is
managed by your school or company, it may block apps that are not signed; ask your administrator.

**The camera or microphone is not listed.** Check that no other app is using it, that it is allowed in the privacy
settings above, then restart PhCapture.

**PhCapture starts, but I see no window.** Since 1.3.0 it opens as a small bar that stays on top of other apps, at the top
right of the screen or where you last left it. Click the gear on it for the full window. To start with the full window, turn
off **Start with only the capture bar** in **Settings › Capture bar**.

**Still stuck?** [Open an issue](https://github.com/jahidmunshi99/PhCapture/issues/new?template=bug_report.yml) and
paste the report from **Settings › Help › Diagnostic report** (personal folder names are hidden).

## Check your download

Every release has a file **SHA256SUMS.txt**. To compare your download with it:

- **Windows (PowerShell):** `Get-FileHash .\PhCapture-Setup-Windows-x64.exe`
- **macOS (Terminal):** `shasum -a 256 ~/Downloads/PhCapture-macOS-Apple-Silicon.dmg`

The result must match the line for that file in SHA256SUMS.txt.

---

<a id="bangla"></a>

## বাংলা: PhCapture ইনস্টল করার নিয়ম

PhCapture সম্পূর্ণ ফ্রি। কোনো অ্যাকাউন্ট, লাইসেন্স কী বা ইন্টারনেট লাগে না।

### ডাউনলোড

| আপনার কম্পিউটার | ডাউনলোড লিংক |
|---|---|
| Windows 10 বা 11 (64-bit) | [PhCapture-Setup-Windows-x64.exe](https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-Setup-Windows-x64.exe) |
| Apple silicon Mac (M1, M2, M3, M4) | [PhCapture-macOS-Apple-Silicon.dmg](https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-macOS-Apple-Silicon.dmg) |
| Intel Mac | [PhCapture-macOS-Intel.dmg](https://github.com/jahidmunshi99/PhCapture/releases/latest/download/PhCapture-macOS-Intel.dmg) |

কোন Mac আছে জানতে:  মেনু › **About This Mac**। "Chip: Apple M…" লেখা থাকলে Apple silicon, "Intel" লেখা থাকলে Intel।

> **সতর্কবার্তা কেন আসে?** বেটা ভার্সন এখনো কোড-সাইন করা হয়নি (সাইনিং সার্টিফিকেটের জন্য প্রতি বছর টাকা লাগে)।
> এর মানে ভাইরাস পাওয়া গেছে তা নয়। অ্যাপটি GitHub Actions-এ এই রিপোজিটরির কোড থেকে প্রকাশ্যে তৈরি হয়।

### Windows

1. **PhCapture-Setup-Windows-x64.exe** ডাউনলোড করুন। Edge যদি বলে ফাইলটি "isn't commonly downloaded", তাহলে
   **…** › **Keep** › **Show more** › **Keep anyway** চাপুন।
2. ফাইলটি খুলুন।
3. নীল বক্সে **"Windows protected your PC"** দেখালে **More info** চাপুন, তারপর **Run anyway**।
4. ইনস্টলারের ধাপগুলো শেষ করুন। Start মেনু থেকে PhCapture চালু করুন।

### macOS

1. আপনার Mac-এর জন্য DMG ডাউনলোড করে খুলুন, **PhCapture**-কে **Applications** ফোল্ডারে টেনে আনুন।
2. Applications থেকে PhCapture খুলুন। "Apple could not verify…" বার্তা এলে **Done** চাপুন (Move to Bin নয়)।
3.  › **System Settings › Privacy & Security**-এ যান, নিচে স্ক্রল করে PhCapture-এর পাশে **Open Anyway** চাপুন।
4. আবার **Open Anyway** চেপে Mac-এর পাসওয়ার্ড দিন। এরপর থেকে অ্যাপটি স্বাভাবিকভাবে খুলবে।
5. প্রথমবার রেকর্ড করার সময় **Screen & System Audio Recording** (এবং দরকার হলে Microphone, Camera) অনুমতি দিন।
   অনুমতি দেওয়ার পর macOS অ্যাপটি বন্ধ করে আবার খুলতে বলবে, এটা স্বাভাবিক।

**"PhCapture is damaged" দেখালে:** Terminal খুলে এই কমান্ডটি চালান, তারপর আবার খুলুন:

```bash
xattr -dr com.apple.quarantine /Applications/PhCapture.app
```

**স্ক্রিন রেকর্ড হয় না, Privacy & Security-তে নিয়ে যায়, অথচ PhCapture চালু করা আছে:** নতুন ভার্সন ইনস্টল করার পর
পুরনো অনুমতিটা পুরনো কপির সাথে থেকে যায়। PhCapture-এর **Allow screen recording** উইন্ডোতে **Fix permission** চাপুন,
তারপর **Screen & System Audio Recording**-এ PhCapture চালু করে **Quit & Reopen** চাপুন। নিজে করতে চাইলে: তালিকায়
PhCapture সিলেক্ট করে **−** দিয়ে মুছুন, **+** দিয়ে Applications থেকে আবার যোগ করুন, তারপর অ্যাপটি বন্ধ করে আবার খুলুন।

### প্রথমবার চালু করার পর

PhCapture চালু করলে স্ক্রিনের উপরে ডান কোণায় শুধু ছোট **Capture Bar** খোলে। বারের **সেটিংস (গিয়ার) আইকনে** ক্লিক করলে
হোম পেজসহ পুরো অ্যাপ খুলবে। শুরুতেই পুরো অ্যাপ চাইলে **Settings › Capture bar**-এ **Start with only the capture bar**
বন্ধ করুন।

### আপডেট

**Settings › Updates**-এ নতুন ভার্সন দেখা যায়। Windows-এ অ্যাপের ভেতর থেকেই আপডেট হয়; macOS-এ নতুন DMG ডাউনলোড করে
আগের মতো Applications-এ রাখুন (**Replace** চাপুন)। আপনার সেটিংস, স্ক্রিনশট ও রেকর্ডিং মুছে যাবে না।

কোনো সমস্যা হলে [এখানে জানান](https://github.com/jahidmunshi99/PhCapture/issues/new?template=bug_report.yml)।
