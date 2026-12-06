# Recording Camera Controls + Lateral Side Guide Implementation Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Enhance video recording with full camera controls (tap-to-focus, exposure, zoom, settings panel) and replace the front-vehicle detection gate with a lateral side-profile silhouette guide + always-enabled manual recording button.

**Architecture:**
Two independent feature groups built on the existing `RecordScreen` / `RecordingOverlay` / frame-processor pipeline. Camera controls extend `cameraStore` and wire through `<Camera>` props. The lateral guide changes the overlay drawing in `RecordingOverlay`, adds a lateral-fit heuristic to the frame processor output, and removes the `vehicle-detected` state gate that blocks the CTA.

**Tech Stack:**
- react-native-vision-camera ^4.7.x — `camera.focus({ x, y })`, `zoom`, `exposure` props
- @shopify/react-native-skia ^2.0.x — Skia Path for silhouette, Circle for focus ring
- react-native-reanimated 4.7.x — SharedValue for focus ring opacity animation
- react-native-gesture-handler 3.3.x — Gesture.Tap() for touch-to-focus
- zustand ^5.0.x + react-native-mmkv — persist new camera settings

**Wiring Manifest:**
| Interface | Implementation | Registration |
|-----------|----------------|--------------|
| `cameraStore.zoom` / `exposure` / `stabilization` | `src/store/cameraStore.ts` | read in `RecordScreen.tsx` → `<Camera>` props |
| `useTouchFocus` | `src/features/recording/hooks/useTouchFocus.ts` | consumed in `RecordScreen.tsx`, focus ring in `RecordingOverlay` |
| `CameraSettingsPanel` | `src/features/recording/components/CameraSettingsPanel.tsx` | rendered in `RecordScreen.tsx` |
| `lateralFitScore` on `DetectionResult` | `vehicleDetectionFrameProcessor.ts` | read in `useVehicleDetection.ts`, forwarded to `RecordingOverlay` |
| Lateral silhouette in `RecordingOverlay` | `RecordingOverlay.tsx` | receives `lateralFitScore: SharedValue<number>` |

**Regression Hotspots:**
| # | Behavior | Location |
|---|----------|----------|
| 1 | `frameProcessor` passed unconditionally to `<Camera>` — NEVER make it conditional | `RecordScreen.tsx:125` |
| 2 | `useSensorLogger` / `useGPSLogger` called ONLY inside `useVideoRecorder`, not in RecordScreen | `RecordScreen.tsx:33-35` |
| 3 | `useRunOnJS` from `react-native-worklets-core` (NOT `runOnJS` from reanimated) inside frame processors | `vehicleDetectionFrameProcessor.ts:31` |
| 4 | Babel plugin order: worklets-core FIRST, reanimated LAST — do not change `babel.config.js` | `babel.config.js` |
| 5 | `detectionBBox` SharedValue must still be updated (even if bbox box is replaced by silhouette) so the store confidence stays wired | `useVehicleDetection.ts:31` |

---

## Rebuild vs Hot-Reload Decision Table

None of the 8 tasks in this plan install new native packages or touch `android/` or `app.config.ts`. All changes are `.ts` / `.tsx` only.

| Scenario | Action needed |
|----------|--------------|
| First run of this plan | Full `expo run:android` build (once) |
| After Task 1–8 TS/TSX edits | Metro hot-reload (automatic, ~2s) |
| Hooks with stable references changed (e.g. `useCallback` deps changed) | Force-restart app (see Task 0 step 5) |
| Any npm package installed | Full `expo run:android` rebuild |
| `android/` or `app.config.ts` changed | Full `expo run:android` rebuild |

**Rule of thumb for this plan:** One build to start the session. After that, save the file → Metro reloads. If the change doesn't appear, force-restart. Only rebuild if a new native package is added.

---

## Task 0: Device Session Bootstrap

**Complete this before starting Task 1. Do not skip.**

**Step 1: Verify device is connected**
```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb devices
```
Expected output includes:
```
RFCX11DEFAX    device
```
If it shows `offline` or is missing: unplug/replug USB, approve the "Allow USB debugging?" dialog on the phone, re-run.

**Step 2: Kill any running emulators**
```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb -e emu kill 2>/dev/null || true
/Users/E67244/Library/Android/sdk/platform-tools/adb devices
```
Only `RFCX11DEFAX` should remain. An emulator will hijack `expo run:android`.

**Step 3: Confirm `local.properties` exists**
```bash
cat /Users/E67244/Documents/Senna/Senna-APP/senna-app/android/local.properties
```
Expected: `sdk.dir=/Users/E67244/Library/Android/sdk`
If missing:
```bash
echo "sdk.dir=/Users/E67244/Library/Android/sdk" > /Users/E67244/Documents/Senna/Senna-APP/senna-app/android/local.properties
```

**Step 4: Run the initial build**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app

JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
ANDROID_HOME="/Users/E67244/Library/Android/sdk" \
PATH=~/.nvm/versions/node/v22.15.0/bin:/Users/E67244/Library/Android/sdk/platform-tools:$PATH \
~/.nvm/versions/node/v22.15.0/bin/node \
~/.nvm/versions/node/v22.15.0/bin/npx expo run:android --device RFCX11DEFAX
```
Expected final lines: `BUILD SUCCESSFUL` → `› Installing app-debug.apk` → `› Opening senna://...`
Build takes 11–30s incremental, 3–5 min on a cold Gradle cache.

**Step 5: Set up Metro reverse port forwarding**
Run this after the build completes and Metro is running:
```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
```
Verify Metro is reachable:
```bash
curl -s http://localhost:8081/status
```
Expected: `packager-status:running`

**Step 6: Grant permissions (first install only)**
```bash
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.CAMERA
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.READ_MEDIA_IMAGES
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.ACCESS_FINE_LOCATION
adb -s RFCX11DEFAX shell pm grant com.senna.vehiclecapture android.permission.ACCESS_COARSE_LOCATION
```

**Step 7: Open a logcat stream in a second terminal**

Keep this running in a separate terminal for the entire session:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID | grep -E "ReactNativeJS|VideoRecorder|VehicleDetect|CameraError"
```
If the PID changes after a force-restart, re-run the PID line.

**Step 8: Force-restart helper (use between tasks when Metro doesn't pick up a change)**
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture
sleep 2
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

**Gate:** Do not start Task 1 until the app is running on the S24, the camera preview is visible, and logcat is streaming.

---

## Phase A — Camera Controls

### Task 1: Extend `cameraStore` with zoom, exposure, and stabilization settings

**Spec:**
- Add `zoom: number` (1 = native, min 1, max device.maxZoom), persisted
- Add `exposureCompensation: number` (EV, range –2.0 to +2.0, default 0), persisted
- Add `videoStabilizationMode: 'auto' | 'cinematic' | 'off'` (default `'auto'`), persisted
- Add setters for each

**Files:**
- Modify: `src/store/cameraStore.ts`

**Step 1: Update the store**

Replace the contents of `src/store/cameraStore.ts`:

```typescript
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';
import type { FlashMode, LensType } from '@features/camera';

export type StabilizationMode = 'auto' | 'cinematic' | 'off';

interface CameraState {
  activeLens: LensType;
  flashMode: FlashMode;
  isHDREnabled: boolean;
  zoom: number;
  exposureCompensation: number;
  videoStabilizationMode: StabilizationMode;
  setActiveLens: (lens: LensType) => void;
  setFlashMode: (mode: FlashMode) => void;
  setHDR: (enabled: boolean) => void;
  setZoom: (zoom: number) => void;
  setExposureCompensation: (ev: number) => void;
  setVideoStabilizationMode: (mode: StabilizationMode) => void;
}

const mmkvStorage = {
  getItem: (name: string) => storage.getString(name) ?? null,
  setItem: (name: string, value: string) => storage.set(name, value),
  removeItem: (name: string) => storage.delete(name),
};

export const useCameraStore = create<CameraState>()(
  persist(
    (set) => ({
      activeLens: 'wide',
      flashMode: 'auto',
      isHDREnabled: false,
      zoom: 1,
      exposureCompensation: 0,
      videoStabilizationMode: 'auto',
      setActiveLens: (lens) => set({ activeLens: lens }),
      setFlashMode: (mode) => set({ flashMode: mode }),
      setHDR: (enabled) => set({ isHDREnabled: enabled }),
      setZoom: (zoom) => set({ zoom }),
      setExposureCompensation: (ev) => set({ exposureCompensation: ev }),
      setVideoStabilizationMode: (mode) => set({ videoStabilizationMode: mode }),
    }),
    {
      name: 'camera-settings',
      storage: createJSONStorage(() => mmkvStorage),
    },
  ),
);
```

**Step 2: Verify TypeScript compiles**
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```
Expected: No errors on `cameraStore.ts`

**Step 3: Commit**
```bash
git add src/store/cameraStore.ts
git commit -m "feat(store): add zoom, exposureCompensation, videoStabilizationMode to cameraStore"
```

---

### Task 2: Wire zoom, exposure, and stabilization to `<Camera>`

**Spec:**
- Read `zoom`, `exposureCompensation`, `videoStabilizationMode` from `cameraStore`
- Pass them as props to `<Camera>` in `RecordScreen`
- Replace hardcoded `videoStabilizationMode="auto"` with the store value

**Files:**
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Update Camera props in RecordScreen**

In `RecordScreen.tsx`, add store reads and update `<Camera>`:

```typescript
// After existing store reads (line ~27), add:
const zoom = useCameraStore((s) => s.zoom);
const exposureCompensation = useCameraStore((s) => s.exposureCompensation);
const videoStabilizationMode = useCameraStore((s) => s.videoStabilizationMode);
```

Update the `<Camera>` element (replace the existing one at lines 117–128):

```tsx
<Camera
  ref={cameraRef}
  style={StyleSheet.absoluteFill}
  device={device}
  {...(format != null && { format })}
  isActive={true}
  video={true}
  audio={false}
  frameProcessor={frameProcessor}
  enableZoomGesture={false}
  zoom={zoom}
  exposure={exposureCompensation}
  videoStabilizationMode={videoStabilizationMode}
/>
```

Note: `enableZoomGesture={false}` stays — we handle zoom via our settings panel (Task 4).

**Step 2: Add import for `useCameraStore`**

`RecordScreen.tsx` currently doesn't import `useCameraStore`. Add at the top:
```typescript
import { useCameraStore } from '@store/index';
```

**Step 3: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

**Step 4: Device test**

Task 2 is pure TS — no rebuild needed. Metro hot-reloads automatically on save.

If the change doesn't appear after ~3s, force-restart:
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && \
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && \
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Watch logcat for camera errors:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID 2>&1 | grep -iE "camera|session|broken pipe|error"
```

Confirm on device:
- [ ] Camera preview visible — no black screen, no crash
- [ ] No `session/invalid-output-configuration: Broken pipe` in logcat (would mean frameProcessor was detached)
- [ ] `videoStabilizationMode` from store applies (no way to visually confirm — just no crash)

**Step 5: Commit**
```bash
git add src/features/recording/components/RecordScreen.tsx
git commit -m "feat(record): wire zoom, exposure, stabilization from cameraStore to Camera"
```

---

### Task 3: Touch-to-focus — hook + gesture layer + focus ring

**Spec:**
- `useTouchFocus` hook: given a `cameraRef`, exposes `handleFocusTap({ x, y })` which calls `camera.focus({ x, y })` and signals the overlay to show a focus ring for 1.5s
- Focus ring: Skia `Circle` + `RoundedRect` border at the tap point, opacity driven by a Reanimated SharedValue that decays to 0
- Gesture layer: a full-screen `Pressable` between Camera and RecordingOverlay, intercepting taps

**Files:**
- Create: `src/features/recording/hooks/useTouchFocus.ts`
- Modify: `src/features/recording/components/RecordScreen.tsx`
- Modify: `src/features/recording/components/RecordingOverlay.tsx`

**Step 1: Create `useTouchFocus.ts`**

```typescript
// src/features/recording/hooks/useTouchFocus.ts
import { useCallback, useRef } from 'react';
import { useSharedValue, withTiming, withSequence } from 'react-native-reanimated';
import type { Camera } from 'react-native-vision-camera';

export interface FocusRingState {
  focusX: ReturnType<typeof useSharedValue<number>>;
  focusY: ReturnType<typeof useSharedValue<number>>;
  focusRingOpacity: ReturnType<typeof useSharedValue<number>>;
}

export function useTouchFocus(cameraRef: React.RefObject<Camera | null>): {
  focusRing: FocusRingState;
  handleFocusTap: (x: number, y: number) => void;
} {
  const focusX = useSharedValue(0);
  const focusY = useSharedValue(0);
  const focusRingOpacity = useSharedValue(0);

  const handleFocusTap = useCallback(
    (x: number, y: number) => {
      if (cameraRef.current == null) return;

      focusX.value = x;
      focusY.value = y;
      // Flash in, hold, fade out
      focusRingOpacity.value = withSequence(
        withTiming(1, { duration: 100 }),
        withTiming(1, { duration: 800 }),
        withTiming(0, { duration: 400 }),
      );

      void cameraRef.current.focus({ x, y });
    },
    [cameraRef, focusX, focusY, focusRingOpacity],
  );

  return {
    focusRing: { focusX, focusY, focusRingOpacity },
    handleFocusTap,
  };
}
```

**Step 2: Add focus ring to `RecordingOverlay.tsx`**

Add new props to `RecordingOverlayProps`:
```typescript
import type { FocusRingState } from '../hooks/useTouchFocus';

interface RecordingOverlayProps {
  detectionBBox: SharedValue<[number, number, number, number, number]>;
  vibrationMagnitude: SharedValue<number>;
  elapsedSeconds: SharedValue<number>;
  lateralFitScore: SharedValue<number>;   // added in Task 5 — accept 0 as default for now
  focusRing: FocusRingState;              // new
}
```

Inside the Canvas, add after the existing elements:
```tsx
{/* Touch-to-focus ring — fades in on tap, decays over 1.5s */}
<Group opacity={focusRing.focusRingOpacity}>
  <RoundedRect
    x={useDerivedValue(() => focusRing.focusX.value - 30)}
    y={useDerivedValue(() => focusRing.focusY.value - 30)}
    width={60}
    height={60}
    r={4}
    color="#ffffff"
    style="stroke"
    strokeWidth={1.5}
  />
  {/* Centre crosshair dot */}
  <Circle
    cx={focusRing.focusX}
    cy={focusRing.focusY}
    r={3}
    color="#ffffff"
  />
</Group>
```

Note: `RoundedRect` `x`/`y` props accept `SharedValue<number>` directly in Skia 2.x — no need to wrap in `useDerivedValue` for simple offset arithmetic. Use `useDerivedValue` for computed values:
```typescript
const focusBoxLeft = useDerivedValue(() => focusRing.focusX.value - 30);
const focusBoxTop  = useDerivedValue(() => focusRing.focusY.value - 30);
```

**Step 3: Wire in `RecordScreen.tsx`**

```typescript
// After useVehicleDetection() line:
const { focusRing, handleFocusTap } = useTouchFocus(cameraRef);
```

Add import:
```typescript
import { useTouchFocus } from '../hooks/useTouchFocus';
```

Add a tap gesture layer between `<Camera>` and `<RecordingOverlay>`:
```tsx
{/* Tap-to-focus gesture layer — sits above Camera (zIndex 5), below Skia overlay (zIndex 20) */}
<Pressable
  style={[StyleSheet.absoluteFill, { zIndex: 5 }]}
  onPress={(e) => {
    const { locationX, locationY } = e.nativeEvent;
    handleFocusTap(locationX, locationY);
  }}
/>
```

Pass `focusRing` to `<RecordingOverlay>`:
```tsx
<RecordingOverlay
  detectionBBox={detectionBBox}
  vibrationMagnitude={vibrationMagnitude}
  elapsedSeconds={elapsedSeconds}
  lateralFitScore={lateralFitScore}   // placeholder SharedValue from Task 5
  focusRing={focusRing}
/>
```

Add import: `import { Pressable } from 'react-native';`

**Step 4: Temporarily pass a stub `lateralFitScore`**

Until Task 5 adds it to `useVehicleDetection`, declare a stub in RecordScreen:
```typescript
const lateralFitScore = useSharedValue(0); // replaced in Task 5
```

**Step 5: Verify TS + device test**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

Task 3 is pure TS — Metro hot-reloads on save. If the focus ring doesn't appear after saving, force-restart (hooks with stable refs sometimes need it):
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && \
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && \
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Watch for focus-related errors in logcat:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID | grep -iE "focus|camera|ReactNativeJS"
```

On device:
- [ ] Tap anywhere on the camera live view → white square ring appears at tap point
- [ ] Ring fades out within 1.5s
- [ ] No crash / no blank screen after tap
- [ ] Logcat shows no `camera.focus` errors
- [ ] The CTA button (bottom bar) still receives taps — the Pressable gesture layer must not block it. Test: tap the bottom bar button, confirm it responds.

**Step 6: Commit**
```bash
git add src/features/recording/hooks/useTouchFocus.ts \
        src/features/recording/components/RecordScreen.tsx \
        src/features/recording/components/RecordingOverlay.tsx
git commit -m "feat(record): tap-to-focus with animated focus ring overlay"
```

---

### Task 4: Camera Settings Panel

**Spec:**
- Gear icon button in top bar (top-right, next to model-loading indicator)
- Slide-up panel from bottom (Animated.Value height, no third-party sheet library)
- Panel rows:
  1. **Exposure** — label "EV", left/right tap buttons (−0.5 / +0.5), range −2 to +2, current value displayed
  2. **Zoom** — label "ZOOM", buttons 1× / 2× (taps set zoom to 1 or 2 in store)
  3. **Stabilization** — label "STAB", segmented: AUTO / CINEMATIC / OFF
  4. **HDR** — label "HDR", toggle switch
  5. **Lens** — label "LENS", segmented: WIDE / ULTRA (only shown if ultraWide device available)
- Tapping backdrop or gear icon again closes panel
- Uses design tokens: `Colors`, `Spacing`, `Radius`, `FontFamily` from `src/shared/ui/tokens.ts`

**Files:**
- Create: `src/features/recording/components/CameraSettingsPanel.tsx`
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Create `CameraSettingsPanel.tsx`**

```typescript
// src/features/recording/components/CameraSettingsPanel.tsx
import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
  Animated,
} from 'react-native';
import { Colors, Spacing, Radius, FontFamily } from '@shared/ui/tokens';
import { useCameraStore } from '@store/index';
import { useCameraDevices } from 'react-native-vision-camera';
import type { StabilizationMode } from '@store/cameraStore';

interface Props {
  visible: boolean;
}

export function CameraSettingsPanel({ visible }: Props) {
  const zoom = useCameraStore((s) => s.zoom);
  const setZoom = useCameraStore((s) => s.setZoom);
  const exposureCompensation = useCameraStore((s) => s.exposureCompensation);
  const setExposureCompensation = useCameraStore((s) => s.setExposureCompensation);
  const videoStabilizationMode = useCameraStore((s) => s.videoStabilizationMode);
  const setVideoStabilizationMode = useCameraStore((s) => s.setVideoStabilizationMode);
  const isHDREnabled = useCameraStore((s) => s.isHDREnabled);
  const setHDR = useCameraStore((s) => s.setHDR);
  const activeLens = useCameraStore((s) => s.activeLens);
  const setActiveLens = useCameraStore((s) => s.setActiveLens);

  const devices = useCameraDevices();
  const hasUltraWide = devices.some(
    (d) => d.position === 'back' && d.physicalDevices.includes('ultra-wide-angle-camera'),
  );

  const clampEV = (val: number) => Math.round(Math.min(2, Math.max(-2, val)) * 10) / 10;

  if (!visible) return null;

  return (
    <View style={styles.panel}>
      {/* Exposure */}
      <View style={styles.row}>
        <Text style={styles.label}>EV</Text>
        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setExposureCompensation(clampEV(exposureCompensation - 0.5))}
          >
            <Text style={styles.stepBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.valueText}>
            {exposureCompensation >= 0 ? '+' : ''}{exposureCompensation.toFixed(1)}
          </Text>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setExposureCompensation(clampEV(exposureCompensation + 0.5))}
          >
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Zoom */}
      <View style={styles.row}>
        <Text style={styles.label}>ZOOM</Text>
        <View style={styles.controls}>
          {([1, 2] as const).map((z) => (
            <TouchableOpacity
              key={z}
              style={[styles.segBtn, zoom === z && styles.segBtnActive]}
              onPress={() => setZoom(z)}
            >
              <Text style={[styles.segBtnText, zoom === z && styles.segBtnTextActive]}>
                {z}×
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Stabilization */}
      <View style={styles.row}>
        <Text style={styles.label}>STAB</Text>
        <View style={styles.controls}>
          {(['auto', 'cinematic', 'off'] as StabilizationMode[]).map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[styles.segBtn, videoStabilizationMode === mode && styles.segBtnActive]}
              onPress={() => setVideoStabilizationMode(mode)}
            >
              <Text
                style={[
                  styles.segBtnText,
                  videoStabilizationMode === mode && styles.segBtnTextActive,
                ]}
              >
                {mode.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* HDR */}
      <View style={styles.row}>
        <Text style={styles.label}>HDR</Text>
        <Switch
          value={isHDREnabled}
          onValueChange={setHDR}
          trackColor={{ true: Colors.accent, false: 'rgba(255,255,255,0.2)' }}
          thumbColor={Colors.white}
        />
      </View>

      {/* Lens — only when ultraWide camera present */}
      {hasUltraWide && (
        <View style={styles.row}>
          <Text style={styles.label}>LENS</Text>
          <View style={styles.controls}>
            {(['wide', 'ultraWide'] as const).map((lens) => (
              <TouchableOpacity
                key={lens}
                style={[styles.segBtn, activeLens === lens && styles.segBtnActive]}
                onPress={() => setActiveLens(lens)}
              >
                <Text
                  style={[
                    styles.segBtnText,
                    activeLens === lens && styles.segBtnTextActive,
                  ]}
                >
                  {lens === 'wide' ? 'WIDE' : 'ULTRA'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: Spacing.base,
    right: Spacing.base,
    bottom: 130,
    backgroundColor: 'rgba(0,0,0,0.80)',
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
    zIndex: 25,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  label: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1.5,
    width: 50,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: Colors.white,
    fontFamily: FontFamily.sansBold,
    fontSize: 18,
  },
  valueText: {
    color: Colors.white,
    fontFamily: FontFamily.monoMedium,
    fontSize: 14,
    minWidth: 44,
    textAlign: 'center',
  },
  segBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.xs,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  segBtnActive: {
    backgroundColor: Colors.accent,
  },
  segBtnText: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1,
  },
  segBtnTextActive: {
    color: Colors.white,
  },
});
```

**Step 2: Wire settings panel into `RecordScreen.tsx`**

Add a boolean state for panel visibility:
```typescript
const [settingsPanelVisible, setSettingsPanelVisible] = React.useState(false);
```

In the top bar `SafeAreaView`, add gear button to the right:
```tsx
<SafeAreaView style={styles.topBar}>
  <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
    <Text style={styles.backButtonText}>✕</Text>
  </TouchableOpacity>
  {!isModelLoaded && (
    <Text style={styles.modelLoading}>Loading model…</Text>
  )}
  {/* Gear button — right side */}
  <TouchableOpacity
    style={[styles.backButton, styles.gearButton]}
    onPress={() => setSettingsPanelVisible((v) => !v)}
  >
    <Text style={styles.backButtonText}>⚙</Text>
  </TouchableOpacity>
</SafeAreaView>
```

Add `gearButton` style:
```typescript
gearButton: { marginLeft: 'auto' },
```

Add the panel (above the `bottomBar` View):
```tsx
<CameraSettingsPanel visible={settingsPanelVisible} />
```

Add import:
```typescript
import { CameraSettingsPanel } from './CameraSettingsPanel';
```

**Step 3: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

**Step 4: Device test**

Task 4 is pure TS — Metro hot-reloads on save. Force-restart if the gear icon doesn't appear:
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && \
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && \
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Watch for JS errors in logcat while interacting with the panel:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID | grep ReactNativeJS
```

On device:
- [ ] ⚙ button visible in top-right of RecordScreen
- [ ] Tap ⚙ → settings panel slides into view above the CTA button
- [ ] Tap ⚙ again → panel hides
- [ ] EV −/+ buttons step by 0.5, clamped at ±2.0
- [ ] Zoom 1× / 2× highlight the active selection
- [ ] Stabilization AUTO/CINEMATIC/OFF segments work
- [ ] HDR toggle changes state
- [ ] Navigate back to menu, re-enter RecordScreen → all settings values persist (MMKV)
- [ ] Camera preview never goes black while interacting with the panel

**Step 5: Commit**
```bash
git add src/features/recording/components/CameraSettingsPanel.tsx \
        src/features/recording/components/RecordScreen.tsx
git commit -m "feat(record): camera settings panel with EV, zoom, stabilization, HDR, lens"
```

---

## Phase B — Lateral Detection Guide + Manual Recording

### Task 5: Add lateral alignment heuristic to `DetectionResult`

**Spec:**
- COCO-SSD detects "car" class regardless of viewing angle; we can't distinguish front vs side from class alone
- Add a `lateralFitScore: number` (0–1) to `DetectionResult` based on bbox aspect ratio:
  - A car seen from the side produces a wide, shallow bbox (width >> height)
  - Score = `clamp((bboxAspectRatio - 1.0) / 1.5, 0, 1)` where aspectRatio = width/height
  - Score 0 = square/tall (not lateral), Score 1 = aspect ≥ 2.5:1 (clearly lateral side view)
  - Combined with confidence: effective guidance = `confidence * lateralFitScore`
- `useVehicleDetection` forwards `lateralFitScore` as a SharedValue to the overlay

**Files:**
- Modify: `src/features/recording/frame-processors/vehicleDetectionFrameProcessor.ts`
- Modify: `src/features/recording/hooks/useVehicleDetection.ts`
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Update `DetectionResult` and frame processor**

In `vehicleDetectionFrameProcessor.ts`, update `DetectionResult`:
```typescript
export interface DetectionResult {
  confidence: number;
  lateralFitScore: number;  // NEW: 0–1, how well bbox matches a side-profile shape
  boundingBox: { left: number; top: number; right: number; bottom: number } | null;
}
```

In the `for` loop where `bestBox` is computed, also compute `lateralFitScore`:
```typescript
let bestLateralFitScore = 0;

for (let i = 0; i < numDetections; i++) {
  const classId = Math.round(classes[i] ?? 0);
  const score = scores[i] ?? 0;

  if (
    classId === CAR_CLASS_INDEX &&
    score > CONFIDENCE_THRESHOLD &&
    score > bestConfidence
  ) {
    bestConfidence = score;
    const ymin = boxes[i * 4 + 0] ?? 0;
    const xmin = boxes[i * 4 + 1] ?? 0;
    const ymax = boxes[i * 4 + 2] ?? 0;
    const xmax = boxes[i * 4 + 3] ?? 0;
    bestBox = { left: xmin, top: ymin, right: xmax, bottom: ymax };

    // Lateral fit: wide bbox (side profile) scores higher than square/tall bbox
    const bboxW = xmax - xmin;
    const bboxH = ymax - ymin;
    const aspectRatio = bboxH > 0 ? bboxW / bboxH : 0;
    // Maps aspect 1.0→0.0, aspect 2.5→1.0
    bestLateralFitScore = Math.min(Math.max((aspectRatio - 1.0) / 1.5, 0), 1);
  }
}

reportDetection({ confidence: bestConfidence, lateralFitScore: bestLateralFitScore, boundingBox: bestBox });
```

**Step 2: Forward `lateralFitScore` in `useVehicleDetection.ts`**

Add `lateralFitScore` SharedValue:
```typescript
const lateralFitScore = useSharedValue(0);
```

Update `handleDetection`:
```typescript
const handleDetection = useCallback(
  (result: DetectionResult) => {
    setDetectionConfidence(result.confidence);
    lateralFitScore.value = result.lateralFitScore;
    if (result.boundingBox != null) {
      const { left, top, right, bottom } = result.boundingBox;
      detectionBBox.value = [left, top, right, bottom, result.confidence];
    } else {
      detectionBBox.value = [0, 0, 0, 0, 0];
    }
  },
  [setDetectionConfidence, detectionBBox, lateralFitScore],
);
```

Return it from the hook:
```typescript
return {
  frameProcessor,
  detectionBBox,
  lateralFitScore,       // NEW
  isModelLoaded: model.state === 'loaded',
};
```

**Step 3: Wire in `RecordScreen.tsx`**

```typescript
const { frameProcessor, detectionBBox, lateralFitScore, isModelLoaded } = useVehicleDetection();
```

Remove the stub `useSharedValue(0)` added in Task 3. Pass real `lateralFitScore` to `<RecordingOverlay>`.

**Step 4: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

**Step 5: Commit**
```bash
git add src/features/recording/frame-processors/vehicleDetectionFrameProcessor.ts \
        src/features/recording/hooks/useVehicleDetection.ts \
        src/features/recording/components/RecordScreen.tsx
git commit -m "feat(detection): add lateralFitScore heuristic for side-profile vehicle alignment"
```

---

### Task 6: Lateral silhouette guide in `RecordingOverlay`

**Spec:**
- Draw a soft car side-profile silhouette in the Skia Canvas
- Always visible: ghost white at 10% opacity when no vehicle in frame
- Becomes colored as vehicle aligns: yellow (confidence > 0.3), green (confidence > 0.55 AND lateralFitScore > 0.5)
- The silhouette fills a region centered horizontally, in the middle-lower third of the portrait screen
- Path is defined in a 360×160 coordinate space and positioned/scaled via a Skia `Group` transform
- The existing bounding box (`Rect`) is kept but reduced to a subtle reference indicator

**Coordinate math:**
```
Path space: 360 wide × 160 tall
Target region (portrait screen ~390px wide):
  - width  = screenWidth * 0.92  → scale = (screenWidth * 0.92) / 360
  - height = scale * 160          (maintain aspect)
  - x offset = (screenWidth - targetWidth) / 2
  - y offset = screenHeight * 0.38  (upper-middle of frame)
```

**Files:**
- Modify: `src/features/recording/components/RecordingOverlay.tsx`

**Step 1: Define the lateral silhouette path constant (top of file)**

```typescript
// Lateral car side-profile path in 360×160 coordinate space.
// Represents a generic sedan viewed from the driver side.
// Origin (0,0) = top-left of path bounding box.
//   Roof:  x=60..300, y=0..30
//   Body:  x=0..360, y=30..130
//   Wheel arches cut out at x≈70-110 (front) and x≈250-290 (rear)
const LATERAL_SILHOUETTE_PATH =
  'M 0 130 ' +                          // bottom-left
  'L 0 70 ' +                           // left body pillar
  'Q 20 55 50 50 ' +                    // A-pillar curve
  'L 60 20 ' +                          // windshield lower→roof
  'Q 75 0 95 0 ' +                      // roof front corner
  'L 265 0 ' +                          // flat roof
  'Q 285 0 300 15 ' +                   // rear roof corner
  'L 320 50 ' +                         // rear window
  'Q 345 55 360 70 ' +                  // C-pillar curve
  'L 360 130 ' +                        // right body side
  // Rear wheel arch cutout (approximate)
  'Q 300 130 290 118 Q 265 100 250 118 Q 240 130 220 130 ' +
  'L 140 130 ' +
  // Front wheel arch cutout
  'Q 120 130 110 118 Q 90 100 70 118 Q 60 130 40 130 ' +
  'Z';
```

**Step 2: Compute silhouette transform as derived values**

In the component body:
```typescript
const silhouetteTargetW = useDerivedValue(() => width * 0.92);
const silhouetteScale   = useDerivedValue(() => (width * 0.92) / 360);
const silhouetteX       = useDerivedValue(() => (width - width * 0.92) / 2);
const silhouetteY       = useDerivedValue(() => height * 0.38);
```

**Step 3: Compute silhouette color from confidence + lateralFitScore**

```typescript
// Combined alignment quality: good when vehicle detected AND lateral
const alignmentScore = useDerivedValue(
  () => bboxConf.value * lateralFitScore.value,
);

const silhouetteStrokeColor = useDerivedValue(() => {
  const s = alignmentScore.value;
  if (s > 0.4) return '#00ff88';   // green — well aligned
  if (s > 0.15) return '#ffb340';  // amber — close
  return 'rgba(255,255,255,0.4)';  // ghost — no detection
});

const silhouetteFillColor = useDerivedValue(() => {
  const s = alignmentScore.value;
  if (s > 0.4) return 'rgba(0,255,136,0.08)';
  if (s > 0.15) return 'rgba(255,179,64,0.06)';
  return 'rgba(255,255,255,0.03)';
});
```

**Step 4: Render silhouette in Canvas**

Add inside the `<Canvas>` (before the bbox Group):
```tsx
{/* Lateral side-profile silhouette guide */}
<Group
  transform={useDerivedValue(() => [
    { translateX: silhouetteX.value },
    { translateY: silhouetteY.value },
    { scale: silhouetteScale.value },
  ])}
>
  {/* Fill */}
  <Path path={LATERAL_SILHOUETTE_PATH} color={silhouetteFillColor} style="fill" />
  {/* Outline */}
  <Path
    path={LATERAL_SILHOUETTE_PATH}
    color={silhouetteStrokeColor}
    style="stroke"
    strokeWidth={useDerivedValue(() => 1.5 / silhouetteScale.value)}
  />
</Group>
```

Note: `strokeWidth` is divided by scale so it appears as ~1.5px regardless of transform.

**Step 5: Accept `lateralFitScore` prop in overlay**

Update `RecordingOverlayProps` (this was already added in Task 3 as a placeholder):
```typescript
interface RecordingOverlayProps {
  detectionBBox: SharedValue<[number, number, number, number, number]>;
  vibrationMagnitude: SharedValue<number>;
  elapsedSeconds: SharedValue<number>;
  lateralFitScore: SharedValue<number>;
  focusRing: FocusRingState;
}
```

Add `lateralFitScore` to the destructured props.

**Step 6: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

**Step 7: Device test**

Task 6 is pure TS — Metro hot-reloads on save. Force-restart if silhouette doesn't appear:
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && \
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && \
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Watch for Skia or frame processor errors:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID | grep -iE "skia|ReactNativeJS|worklet|frame"
```

On device — test with the S24 camera pointed at a real car or a photo of a car's side profile:
- [ ] Ghost outline (white, low opacity) always visible on empty camera view
- [ ] Pointing at a car front-on → outline turns amber (confidence up, but aspect ratio still near 1:1)
- [ ] Pointing at a car fully side-on → outline turns green (wide bbox = high lateralFitScore)
- [ ] No crash / no Skia rendering error in logcat
- [ ] Bounding box rect (from previous code) still faintly visible as reference

If the silhouette doesn't color-change correctly when pointing at a photo of a car:
- Confirm COCO-SSD is loaded: logcat should NOT show "Loading detection model…" text after ~5s
- Lower `CONFIDENCE_THRESHOLD` temporarily to `0.3` in `vehicleDetectionFrameProcessor.ts` for testing, revert after

**Step 8: Commit**
```bash
git add src/features/recording/components/RecordingOverlay.tsx
git commit -m "feat(overlay): lateral side-profile silhouette guide with confidence-driven color"
```

---

### Task 7: Decouple manual recording button from `vehicle-detected` state gate

**Spec (current behavior):**
- CTA is disabled (`ctaEnabled = false`) when `status === 'idle'`
- Recording only starts after auto-detection raises `status` to `'vehicle-detected'`
- Label shows "ALIGN VEHICLE FRONT" in idle

**Spec (new behavior):**
- CTA is **always enabled** when `status === 'idle'` or `'vehicle-detected'`
- Label in idle → "START RECORDING"
- Detection confidence still drives the silhouette color (visual guide), but does NOT block the button
- The `vehicle-detected` status is removed from the state machine (reduces confusion; detection is UI-only now)
- Effect that auto-sets `vehicle-detected` from confidence is removed
- `RecordingStatus` type: remove `'vehicle-detected'`

**Files:**
- Modify: `src/features/recording/types.ts`
- Modify: `src/store/recordingStore.ts`
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Remove `vehicle-detected` from `RecordingStatus`**

In `src/features/recording/types.ts`:
```typescript
export type RecordingStatus =
  | 'idle'
  | 'recording'
  | 'paused'
  | 'stopping'
  | 'complete';
```

**Step 2: Remove `setDetectionConfidence` auto-status effect in `RecordScreen.tsx`**

Delete lines 71–75 (the effect that auto-sets `vehicle-detected`):
```typescript
// DELETE THIS ENTIRE EFFECT:
useEffect(() => {
  if (status === 'idle' || status === 'vehicle-detected') {
    setStatus(detectionConfidence >= 0.55 ? 'vehicle-detected' : 'idle');
  }
}, [detectionConfidence, status, setStatus]);
```

Also remove `detectionConfidence` from RecordScreen (it's no longer used by the status machine). Remove:
```typescript
const detectionConfidence = useRecordingStore((s) => s.currentVehicleDetectionConfidence);
```

**Step 3: Update `handleCTA` in `RecordScreen.tsx`**

```typescript
const handleCTA = useCallback(() => {
  if (status === 'idle') {
    startRecording();
  } else if (status === 'recording') {
    void stopRecording();
  }
}, [status, startRecording, stopRecording]);
```

**Step 4: Update CTA labels and enabled state**

```typescript
const ctaLabel: Record<string, string> = {
  idle:     'START RECORDING',
  recording: 'STOP RECORDING',
  paused:   'RESUME',
  stopping:  'SAVING\u2026',
  complete:  'DONE',
};

const ctaEnabled = status === 'idle' || status === 'recording';
const ctaStyle = status === 'recording' ? styles.ctaStop : styles.ctaStart;
```

**Step 5: Verify no remaining references to `'vehicle-detected'`**

```bash
grep -r "vehicle-detected" /Users/E67244/Documents/Senna/Senna-APP/senna-app/src
```
Expected: 0 results

**Step 6: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

**Step 7: Device test**

Task 7 is pure TS — Metro hot-reloads on save.

After saving, if the app still shows the old "ALIGN VEHICLE FRONT" label, force-restart (zustand state machine change needs a fresh mount):
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && \
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && \
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Watch for state machine errors and recording events:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID | grep -iE "ReactNativeJS|VideoRecorder|recording"
```

On device:
- [ ] RecordScreen opens → CTA button shows "START RECORDING" immediately (not greyed out)
- [ ] Tap START RECORDING without aligning → recording starts (haptic feedback fires)
- [ ] Red recording ring appears top-right
- [ ] Tap STOP RECORDING → "SAVING…" then navigates back to menu
- [ ] Check logcat for `[VideoRecorder]` errors — should be none
- [ ] Silhouette still animates color as car moves in/out of frame during recording

**Step 8: Commit**
```bash
git add src/features/recording/types.ts \
        src/features/recording/components/RecordScreen.tsx
git commit -m "feat(record): manual recording CTA always enabled — detection is guidance-only"
```

---

### Task 8: Guidance instruction text overlay

**Spec:**
- A text banner below the top bar (not inside Skia — use RN `Text` for legibility)
- When `status === 'idle'`: show instruction text that changes with alignment quality
  - No vehicle detected → "POSITION VEHICLE SIDE IN FRAME"
  - Vehicle detected, low lateral fit → "ADJUST ANGLE — SHOW FULL SIDE"
  - Good alignment → "ALIGNED — TAP START RECORDING"
- When `status === 'recording'`: hide the instruction text
- Instruction text uses `FontFamily.monoMedium`, `Colors.white`
- Background: `Colors.overlayDark` pill behind the text

**Files:**
- Create: `src/features/recording/components/RecordingGuidanceText.tsx`
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Create `RecordingGuidanceText.tsx`**

```typescript
// src/features/recording/components/RecordingGuidanceText.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, FontFamily, Spacing, Radius } from '@shared/ui/tokens';
import type { RecordingStatus } from '@features/recording';

interface Props {
  status: RecordingStatus;
  detectionConfidence: number;
  lateralFitScoreJS: number;  // JS-thread copy, updated via useRecordingStore
}

function getInstructionText(
  status: RecordingStatus,
  confidence: number,
  lateralFit: number,
): string | null {
  if (status !== 'idle') return null;

  const alignmentScore = confidence * lateralFit;
  if (alignmentScore > 0.4)  return 'ALIGNED — TAP START RECORDING';
  if (confidence > 0.3)       return 'ADJUST ANGLE — SHOW FULL SIDE';
  return 'POSITION VEHICLE SIDE IN FRAME';
}

function getInstructionColor(confidence: number, lateralFit: number): string {
  const s = confidence * lateralFit;
  if (s > 0.4)  return Colors.success;
  if (s > 0.15) return Colors.warning;
  return Colors.textInverse;
}

export function RecordingGuidanceText({ status, detectionConfidence, lateralFitScoreJS }: Props) {
  const text = getInstructionText(status, detectionConfidence, lateralFitScoreJS);
  if (text == null) return null;

  return (
    <View style={styles.container}>
      <View style={styles.pill}>
        <Text style={[styles.text, { color: getInstructionColor(detectionConfidence, lateralFitScoreJS) }]}>
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 22,
  },
  pill: {
    backgroundColor: Colors.overlayDark,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
  },
  text: {
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1.5,
  },
});
```

**Step 2: Wire JS-thread copy of `lateralFitScore` in the store**

The `lateralFitScore` SharedValue lives on the UI thread. To read it on the JS thread for instruction text logic, we store a JS copy in `recordingStore`:

Add to `recordingStore.ts`:
```typescript
interface RecordingState {
  // ... existing fields
  currentLateralFitScore: number;
  setLateralFitScore: (score: number) => void;
}

// In create():
currentLateralFitScore: 0,
setLateralFitScore: (score) => set({ currentLateralFitScore: score }),
```

In `useVehicleDetection.ts`, update `handleDetection` to also call `setLateralFitScore`:
```typescript
const setLateralFitScore = useRecordingStore((s) => s.setLateralFitScore);

const handleDetection = useCallback(
  (result: DetectionResult) => {
    setDetectionConfidence(result.confidence);
    setLateralFitScore(result.lateralFitScore);
    lateralFitScore.value = result.lateralFitScore;
    // ... rest unchanged
  },
  [setDetectionConfidence, setLateralFitScore, detectionBBox, lateralFitScore],
);
```

**Step 3: Wire guidance text into `RecordScreen.tsx`**

```typescript
const detectionConfidence = useRecordingStore((s) => s.currentVehicleDetectionConfidence);
const lateralFitScoreJS   = useRecordingStore((s) => s.currentLateralFitScore);
```

Render between RecordingOverlay and SafeAreaView:
```tsx
<RecordingGuidanceText
  status={status}
  detectionConfidence={detectionConfidence}
  lateralFitScoreJS={lateralFitScoreJS}
/>
```

Add import:
```typescript
import { RecordingGuidanceText } from './RecordingGuidanceText';
```

**Step 4: Verify TS**
```bash
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```

**Step 5: Device test**

Task 8 is pure TS — Metro hot-reloads on save. Force-restart if guidance text doesn't appear:
```bash
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && \
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && \
adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```

Watch for JS errors:
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID | grep ReactNativeJS
```

On device — point at a real car or a printed/screen photo of a car's side:
- [ ] No car visible → "POSITION VEHICLE SIDE IN FRAME" in white
- [ ] Car entering frame (front-on or partial) → "ADJUST ANGLE — SHOW FULL SIDE" in amber
- [ ] Car well-aligned side-on → "ALIGNED — TAP START RECORDING" in green
- [ ] Tap START RECORDING → guidance text disappears, red recording ring appears top-right
- [ ] Text does NOT reappear while recording is in progress

**Step 6: Commit**
```bash
git add src/features/recording/components/RecordingGuidanceText.tsx \
        src/features/recording/components/RecordScreen.tsx \
        src/store/recordingStore.ts \
        src/features/recording/hooks/useVehicleDetection.ts
git commit -m "feat(record): alignment guidance text overlay with lateral fit + confidence logic"
```

---

## Final Integration Verification

After all 8 tasks complete, run a full end-to-end debug session on the Samsung Galaxy S24.

### Step 1: Full TypeScript check
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit
```
Expected: 0 errors. Fix any before proceeding.

### Step 2: Confirm no stray `vehicle-detected` references
```bash
grep -r "vehicle-detected" /Users/E67244/Documents/Senna/Senna-APP/senna-app/src
grep -r "vehicle-detected" /Users/E67244/Documents/Senna/Senna-APP/senna-app/app
```
Expected: 0 results in both.

### Step 3: Fresh build on the S24

This is the **one required rebuild** for the session (all 8 tasks are TS-only but we want a clean verified build after all changes):
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app

JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
ANDROID_HOME="/Users/E67244/Library/Android/sdk" \
PATH=~/.nvm/versions/node/v22.15.0/bin:/Users/E67244/Library/Android/sdk/platform-tools:$PATH \
~/.nvm/versions/node/v22.15.0/bin/node \
~/.nvm/versions/node/v22.15.0/bin/npx expo run:android --device RFCX11DEFAX
```

After `› Installing app-debug.apk`:
```bash
adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081
```

### Step 4: Open logcat in a second terminal for the full session
```bash
PID=$(adb -s RFCX11DEFAX shell pidof com.senna.vehiclecapture | tr -d '\r')
adb -s RFCX11DEFAX logcat --pid=$PID 2>&1 | grep -v "SGM\|SurfaceFlinger\|GraphicsEnv\|nativeloader\|jni_lib"
```

### Step 5: Full regression checklist on device

**Camera preview & detection**
- [ ] App opens → camera preview visible immediately, no black screen
- [ ] "Loading model…" badge appears briefly then disappears (~3–5s)
- [ ] No `session/invalid-output-configuration: Broken pipe` in logcat (frameProcessor still unconditional)
- [ ] No `[Frame Processor Error: Regular javascript function]` (worklets/reanimated not mixed)

**Touch-to-focus**
- [ ] Tap anywhere on camera live view → white square ring appears at exact tap point
- [ ] Ring fades out in ~1.5s
- [ ] Multiple taps in quick succession: each ring appears at the correct location
- [ ] Bottom CTA button still responds to taps (Pressable layer doesn't block it)

**Camera settings panel**
- [ ] ⚙ button visible top-right → tap opens panel
- [ ] EV: − steps from 0.0 → −0.5 → −1.0 … floor at −2.0; + mirrors
- [ ] Zoom 1× / 2× highlight active selection; camera zoom changes perceptibly at 2×
- [ ] Stabilization segment switches without crash
- [ ] HDR toggle persists
- [ ] Navigate back to menu → re-enter RecordScreen → all settings preserved (MMKV)
- [ ] ⚙ closes panel; tapping backdrop area closes panel

**Lateral silhouette guide** (point S24 at a car or photo of a car's side profile)
- [ ] Ghost outline visible at all times even with nothing in frame
- [ ] Car front-on → outline turns amber
- [ ] Car clearly side-on (all 4 wheels visible, full profile) → outline turns green
- [ ] No Skia rendering crash in logcat

**Guidance text**
- [ ] "POSITION VEHICLE SIDE IN FRAME" shown in white when no vehicle detected
- [ ] "ADJUST ANGLE — SHOW FULL SIDE" shown in amber when vehicle detected but angle is wrong
- [ ] "ALIGNED — TAP START RECORDING" shown in green when well-aligned
- [ ] Text disappears during recording

**Manual recording button (always enabled)**
- [ ] "START RECORDING" CTA is active immediately — not greyed out at startup
- [ ] Tap without aligning → recording starts (haptic), red ring pulses top-right
- [ ] Tap "STOP RECORDING" → "SAVING…" → navigates back to menu
- [ ] Logcat shows no `[VideoRecorder]` errors

**End-to-end recording flow**
1. Enter RecordScreen
2. See ghost silhouette + "POSITION VEHICLE SIDE IN FRAME"
3. Tap ⚙ → set EV to +0.5
4. Tap on a bright area → focus ring appears
5. Point at car side → silhouette turns green, text shows "ALIGNED — TAP START RECORDING"
6. Tap START RECORDING → recording starts (haptic, red ring)
7. Walk around the car for 5–10s
8. Tap STOP RECORDING → "SAVING…" → returns to menu
9. Verify logcat: no errors throughout

### Step 6: Common error fixes during final verification

| Error in logcat | Cause | Fix |
|-----------------|-------|-----|
| `Broken pipe (-32)` | `frameProcessor` conditionally attached | Confirm it's unconditional in `RecordScreen.tsx` |
| `Regular javascript function 'isWorkletFunction' cannot be shared` | `runOnJS` from reanimated used in frame processor | Verify `useRunOnJS` from `react-native-worklets-core` is used |
| Blank screen after port forward | Metro not reachable | `adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081` then force-restart app |
| Settings don't persist after back-nav | MMKV storage key collision | Check `name: 'camera-settings'` in persist config — must be unique |
| Focus ring appears at wrong location | `locationX/Y` vs `pageX/Y` on Android | Use `e.nativeEvent.locationX / locationY` (relative to Pressable, which is `absoluteFill` = screen coords) |

### Step 7: Clean up the session
```bash
pkill -f "expo run:android" || true
pkill -f "metro" || true
adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-11-22-recording-camera-controls-lateral-guide-plan.md` to implement this plan.

After execution, run `/essentials-check @ai_docs/2026-11-22-recording-camera-controls-lateral-guide-plan.md` to verify.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `cameraStore.zoom / exposure / stabilization` | `src/store/cameraStore.ts` | `RecordScreen.tsx` → `<Camera>` props | Task 1–2 |
| `useTouchFocus` | `src/features/recording/hooks/useTouchFocus.ts` | `RecordScreen.tsx` + `RecordingOverlay.tsx` | Task 3 |
| `CameraSettingsPanel` | `src/features/recording/components/CameraSettingsPanel.tsx` | `RecordScreen.tsx` | Task 4 |
| `DetectionResult.lateralFitScore` | `vehicleDetectionFrameProcessor.ts` | `useVehicleDetection.ts` → SharedValue + store | Task 5 |
| Silhouette Skia path | `RecordingOverlay.tsx` | Receives `lateralFitScore: SharedValue<number>` | Task 6 |
| `RecordingStatus` (no `vehicle-detected`) | `src/features/recording/types.ts` | `recordingStore`, `RecordScreen` | Task 7 |
| `RecordingGuidanceText` | `src/features/recording/components/RecordingGuidanceText.tsx` | `RecordScreen.tsx` | Task 8 |

### Regression Hotspots
| # | Behavior | Old Location | Plan Task | Verified |
|---|----------|-------------|-----------|----------|
| 1 | `frameProcessor` unconditional on `<Camera>` | `RecordScreen.tsx:125` | Task 2 | [ ] |
| 2 | `useRunOnJS` from worklets-core inside frame processor | `vehicleDetectionFrameProcessor.ts:31` | Task 5 | [ ] |
| 3 | Sensor/GPS loggers only in `useVideoRecorder` | `RecordScreen.tsx:33-35` | — | [ ] |
| 4 | Babel plugin order unchanged | `babel.config.js` | — | [ ] |

### External Dependencies (Runtime)
| Dependency | Type | Notes | Verified? |
|------------|------|-------|-----------|
| `react-native-vision-camera` `camera.focus()` | Device API | Requires physical camera; test on S24 | [ ] |
| `camera.focus()` on Android | Platform | Requires Camera2 (minSdk 26 — satisfied) | [ ] |
| `zoom` / `exposure` props on VisionCamera 4.x | Library API | Supported since VC 4.0 | [ ] |
