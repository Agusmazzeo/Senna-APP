# Android Debug Session Guide — Senna App

**Last updated:** 2026-11-22  
**Project root:** `/Users/E67244/Documents/Senna/Senna-APP/senna-app/`  
**Android native dir:** `/Users/E67244/Documents/Senna/Senna-APP/senna-app/android/`

---

## Prerequisites

These are already set up on this machine. Confirm they're still valid before starting a session.

| Tool | Version | Notes |
|------|---------|-------|
| Node | 22.x LTS | Use `~/.nvm/versions/node/v22.15.0/`. **Do NOT use Node 26** — expo-modules-core ESM import breaks |
| Java | 25.0.4 | Use Android Studio's bundled JDK: `/Applications/Android Studio.app/Contents/jbr/Contents/Home`. **Do NOT use system Java 27** — Gradle 9.4.1 rejects class file major version 71 |
| Android SDK | API 34 | Located at `/Users/E67244/Library/Android/sdk` |
| ADB | bundled with SDK | At `/Users/E67244/Library/Android/sdk/platform-tools/adb` |

Environment variables are set in `~/.zshrc` (`ANDROID_HOME`, `JAVA_HOME`). They are **not** inherited by subshells that don't source zshrc — always pass them explicitly (see build command below).

`android/local.properties` must exist with:
```
sdk.dir=/Users/E67244/Library/Android/sdk
```
This file is gitignored. Create it if missing before building.

---

## Standard Build & Run Command

Always use this exact command. All env vars are inline so the shell context doesn't matter.

```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app

JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
ANDROID_HOME="/Users/E67244/Library/Android/sdk" \
PATH=~/.nvm/versions/node/v22.15.0/bin:/Users/E67244/Library/Android/sdk/platform-tools:$PATH \
~/.nvm/versions/node/v22.15.0/bin/node \
~/.nvm/versions/node/v22.15.0/bin/npx expo run:android --device RFCX11DEFAX
```

- `--device RFCX11DEFAX` — targets the physical Samsung Galaxy S24 (SM-S921U1). Get the serial with `adb devices`.
- The build is **incremental** after the first run (11–30s). First build takes ~3–5 min.
- On success you'll see: `BUILD SUCCESSFUL` → `› Installing app-debug.apk` → `› Opening senna://...`

---

## Device Setup

### 1. Connect the phone
Plug in the Samsung Galaxy S24 via USB. On the phone:
- Approve the **"Allow USB debugging?"** dialog.
- Confirm connection: `adb devices` → should show `RFCX11DEFAX  device` (not `offline`).

### 2. Kill emulators if running
An emulator will cause `expo run:android` to target it instead of the phone.
```bash
adb -e emu kill       # kill any running AVD
adb devices           # confirm only RFCX11DEFAX remains
```

### 3. Set up reverse port forwarding
Metro runs on the Mac at port 8081. The phone needs to reach it via USB tunnel (not WiFi, which may be on a different subnet).
```bash
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
```
Do this **after** Metro starts (after the build completes). If the app shows a blank screen or can't connect, re-run this command.

### 4. Grant permissions (first install only)
The app requires camera, media, and location. Grant via adb to skip the in-app dialogs:
```bash
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.CAMERA
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.READ_MEDIA_IMAGES
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.ACCESS_FINE_LOCATION
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.ACCESS_COARSE_LOCATION
```

---

## Launching & Reloading the App

### Manual launch via adb (if app doesn't open automatically)
```bash
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

### Force restart (pick up JS changes without rebuilding)
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture
sleep 2
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```
Metro hot-reloads JS changes automatically. Force-restart is only needed when Metro doesn't pick up a change or after changing hooks with stable references.

### When to do a full native rebuild
A full `expo run:android` rebuild is required when you:
- Install or upgrade any npm package that has native Android code
- Change `app.config.ts` (plugins, permissions, package name)
- Change anything in `android/` directly
- Add new native modules

Pure JS/TS changes (`.ts`, `.tsx`) hot-reload via Metro — no rebuild needed.

---

## Reading Logs

### Metro bundler logs
Metro output is written to the terminal running `expo run:android`. When run in background (via Claude Code), tail the output file:
```bash
tail -f /path/to/task-output-file.output
```

### Android logcat — React Native JS logs
```bash
# Get the app's PID first
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')

# Stream JS console logs and errors
adb -s RFCX11DEFAX logcat --pid=$PID | grep ReactNativeJS
```

### Android logcat — All app logs
```bash
adb -s RFCX11DEFAX logcat --pid=$PID 2>&1 | grep -v "SGM\|SurfaceFlinger\|GraphicsEnv\|nativeloader\|jni_lib"
```

### Check Metro is responding
```bash
curl -s http://localhost:8081/status
# Expected: packager-status:running
```

---

## Common Errors & Fixes

### `Unsupported class file major version 71`
**Cause:** Gradle 9.4.1 doesn't support Java 27 (major version 71).  
**Fix:** Use Android Studio's Java 25 via `JAVA_HOME` as shown in the build command above.

### `SDK location not found`
**Cause:** `android/local.properties` is missing (gitignored).  
**Fix:**
```bash
echo "sdk.dir=/Users/E67244/Library/Android/sdk" > android/local.properties
```

### `react-native-worklets library not found`
**Cause:** `react-native-worklets` (reanimated 4's peer dep) not installed.  
**Fix:** `npm install react-native-worklets@0.13.x --registry https://registry.npmjs.org`

### `Unable to resolve module <X>`
**Cause:** A JS package is installed but its native module isn't in the APK (installed after last build), or the package isn't installed at all.  
**Fix for missing JS package:** `npm install <package> --registry https://registry.npmjs.org`, then force-restart the app (Metro hot-reload picks it up for JS-only packages).  
**Fix for missing native module:** `npm install <package>`, then run a full `expo run:android` rebuild.

### `Cannot find native module 'ExpoXxx'`
**Cause:** Expo package installed after the last native build.  
**Fix:** Full `expo run:android` rebuild.

### `session/invalid-output-configuration: Error configuring streams: Broken pipe (-32)`
**Cause:** Camera session was reconfigured mid-session (e.g., frameProcessor added/removed dynamically, or format changed).  
**Fix:** Ensure `frameProcessor` is always passed to `<Camera>` unconditionally (guard with `model == null` inside the processor). Don't conditionally attach/detach it.

### `[Frame Processor Error: Regular javascript function 'isWorkletFunction' cannot be shared]`
**Cause:** Mixing `runOnJS` from `react-native-reanimated` with VisionCamera frame processors. These run in different worklet runtimes.  
**Fix:** Use `useRunOnJS` from `react-native-worklets-core` in frame processors instead of `runOnJS` from reanimated.

### App opens but shows blank screen / Metro not connecting
**Cause:** The phone can't reach `localhost:8081` — port forwarding not set up, or app opened before forwarding was active.  
**Fix:**
```bash
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

### `expo install --check` shows outdated packages
**Cause:** npm packages don't match Expo SDK 58's expected versions.  
**Fix:** Install with `--registry https://registry.npmjs.org` (Carvana's internal Nexus doesn't have public npm packages):
```bash
npm install <packages> --legacy-peer-deps --registry https://registry.npmjs.org
```

---

## npm Registry Note

This machine's npm config points to Carvana's internal Nexus (`repo.carvana.com`). Public npm packages (expo, react-native, etc.) are **not** available there and will give a `403 Forbidden` error.

Always append `--registry https://registry.npmjs.org` when installing public packages:
```bash
npm install <package> --legacy-peer-deps --registry https://registry.npmjs.org
```

---

## Key Architecture Notes for Debugging

### Worklet runtimes (two separate runtimes coexist)
- **`react-native-worklets-core`** runtime → used by VisionCamera frame processors. Use `useRunOnJS` from this package to hop back to JS from a frame processor.
- **`react-native-worklets`** (reanimated 4 internal) runtime → used by Reanimated animations (`useSharedValue`, `useDerivedValue`, `useAnimatedStyle`). Use `runOnJS` from `react-native-reanimated` here.
- **Never mix them.** Don't use reanimated's `runOnJS` inside a VisionCamera frame processor.

### Babel plugin order (must not change)
```js
plugins: [
  'react-native-worklets-core/plugin',  // VisionCamera worklets — must be first
  'react-native-reanimated/plugin',     // Reanimated 4 — must be last
]
```

### Camera format (1080p 30fps, always)
The format is capped at 1920×1080 / 30fps in both photo and video mode. This keeps the COCO-SSD frame processor fast (resizing from 4K was too expensive). See `src/features/camera/hooks/useCameraFormat.ts`.

### COCO-SSD detection threshold
`CONFIDENCE_THRESHOLD = 0.55` in `src/features/recording/frame-processors/vehicleDetectionFrameProcessor.ts`.  
The button changes from "ALIGN VEHICLE FRONT" → "START RECORDING" when a car is detected above this threshold. Test by pointing at a real car or a photo of a car.

---

## Stopping a Session

```bash
# Kill Metro and expo CLI
pkill -f "expo run:android"
pkill -f "metro"

# Stop the app on device
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture
```

