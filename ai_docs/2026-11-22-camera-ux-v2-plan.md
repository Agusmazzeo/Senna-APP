# Camera UX v2 Implementation Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Replace the placeholder vehicle silhouette with the production SVG shape (colour-reactive on detection), replace rectangular record buttons with a minimal circular CTA, and add full video preview/playback immediately after recording stops and from the review list.

**Architecture:**
- VehicleOverlay gains a `detectionConfidence` SharedValue prop and renders the multi-element SVG shape; colour interpolates cyan→green on the UI thread via `useDerivedValue`.
- RecordScreen gains a Skia-driven circular record button (Reanimated SharedValue for size/colour) and navigates to a new `/preview` route on recording complete.
- A single `VideoPreviewScreen` (expo-video) handles both the post-recording preview and review-list playback, distinguished by the `readonly` search param.

**Tech Stack:** React Native 0.88 · Expo SDK 58 · expo-video (new install) · @shopify/react-native-skia 2.x · react-native-reanimated 4.x · expo-router 5.x · zustand 5.x

**Wiring Manifest:**
| Interface | Implementation | Registration |
|-----------|----------------|--------------|
| `/preview` route | `app/(app)/preview.tsx` | `app/(app)/_layout.tsx` Stack.Screen |
| `VehicleGuide.overlayShape` | `angles.ts` driver-side entry | consumed by `VehicleOverlay.tsx` |
| `latestVideoPath` store field | `recordingStore.ts` | set in `useVideoRecorder.ts` after save |
| `VideoPreviewScreen` | `src/features/recording/components/VideoPreviewScreen.tsx` | exported via `app/(app)/preview.tsx` |

**Regression Hotspots:**
- `useVideoRecorder.ts:34` — `startRecording` callback must still call `addSavedRecording` before setting `latestVideoPath`. Order matters: store entry must exist before preview screen reads it.
- `RecordScreen.tsx:71-83` — existing status-effect for `'complete'` currently calls `router.back()`. This must be replaced (not supplemented) by navigation to preview.
- `VehicleOverlay.tsx:24` — Canvas is `pointerEvents="none"`. Do not add touch handling here.
- `app/(app)/_layout.tsx:5` — existing screens use `headerShown: false`. Preview must inherit this.
- `useVideoRecorder.ts:69` — error path sets `'idle'`, must NOT set `latestVideoPath` on error.

---

## Task 1 — Fix `RecordingStatus` type and extend recording store

**Spec:**
- `'vehicle-detected'` is used in `RecordScreen.tsx` but absent from the `RecordingStatus` union — TypeScript error that must be fixed first.
- Add `latestVideoPath: string | null` + `setLatestVideoPath` to the recording store so the preview route can read the URI without prop drilling.

**Files:**
- Modify: `src/features/recording/types.ts`
- Modify: `src/store/recordingStore.ts`

### Step 1 — Update `RecordingStatus`

In `src/features/recording/types.ts` change:
```typescript
export type RecordingStatus =
  | 'idle'
  | 'vehicle-detected'   // ← ADD THIS
  | 'recording'
  | 'paused'
  | 'stopping'
  | 'complete';
```

### Step 2 — Extend recording store

In `src/store/recordingStore.ts`, add to `RecordingState`:
```typescript
  latestVideoPath: string | null;
  setLatestVideoPath: (path: string | null) => void;
```

Add to the `create` body (initial state + setter):
```typescript
  latestVideoPath: null,
  setLatestVideoPath: (path) => set({ latestVideoPath: path }),
```

### Step 3 — Verify TypeScript compiles

```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -40
```
Expected: zero errors related to `RecordingStatus`.

### Step 4 — Commit
```bash
git add src/features/recording/types.ts src/store/recordingStore.ts
git commit -m "fix: add vehicle-detected status and latestVideoPath to recording store"
```

---

## Task 2 — Install `expo-video` (triggers native rebuild)

**Spec:**
- `expo-video` provides `useVideoPlayer` + `VideoView` for SDK 54+ and is NOT yet in `package.json`.
- Install it, then trigger one full Android rebuild so the native module is linked. All remaining tasks can use hot-reload.

**Files:**
- Modify: `package.json` (automatically, by npm install)

### Step 1 — Install
```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
~/.nvm/versions/node/v22.15.0/bin/npm install expo-video --registry https://registry.npmjs.org
```
Expected: `added 1 package` or similar, no errors.

### Step 2 — Full Android rebuild

```bash
cd /Users/E67244/Documents/Senna/Senna-APP/senna-app
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
ANDROID_HOME="/Users/E67244/Library/Android/sdk" \
PATH=~/.nvm/versions/node/v22.15.0/bin:/Users/E67244/Library/Android/sdk/platform-tools:$PATH \
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx expo run:android --device RFCX11DEFAX
```
Expected: build succeeds, app launches on device.

### Step 3 — Smoke-test import

Temporarily add `import { useVideoPlayer } from 'expo-video';` to any screen and confirm TypeScript does not error:
```bash
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -20
```
Then remove the temporary import.

### Step 4 — Commit
```bash
git add package.json package-lock.json
git commit -m "feat: install expo-video for video preview and playback"
```

---

## Task 3 — Extend `VehicleGuide` type and load the production SVG shape

**Spec:**
- The downloaded SVG (`~/Downloads/vehicle-shape.svg`) is a detailed side-profile sedan in a 1000×400 viewBox with cyan (#00E5FF) strokes.
- Extend `VehicleGuide` with an optional `overlayShape` structure so `VehicleOverlay` can render multiple Skia elements (paths, circles, lines) instead of one `<Path>`.
- Update `driver-side` in `angles.ts` with the exact path/circle data from the SVG.
- Other guides keep their simple string paths (no breaking change).

**Files:**
- Modify: `src/features/vehicle-guides/types.ts`
- Modify: `src/features/vehicle-guides/data/angles.ts`

### Step 1 — Update types

Replace the contents of `src/features/vehicle-guides/types.ts` with:
```typescript
export type VehicleAngle =
  | 'front-34'
  | 'driver-side'
  | 'rear-34'
  | 'passenger-side'
  | 'rear-straight'
  | 'front-straight'
  | 'dashboard'
  | 'odometer'
  | 'vin';

/** A single Skia path element within an overlay shape */
export interface OverlayPath {
  d: string;
  strokeWidth: number;
  opacity?: number;
}

/** A circle element (optionally dashed inner ring) */
export interface OverlayCircle {
  cx: number;
  cy: number;
  r: number;
  strokeWidth: number;
  opacity?: number;
  dashed?: boolean; // renders with DashPathEffect [6,6]
}

/** A line element (optionally dashed) */
export interface OverlayLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth: number;
  opacity?: number;
  dashed?: [number, number]; // [dash, gap]
}

/**
 * Rich overlay shape for guides that use production SVG data.
 * viewBox is the original SVG coordinate space; VehicleOverlay scales it to screen.
 */
export interface VehicleOverlayShape {
  viewBox: { width: number; height: number };
  paths: OverlayPath[];
  circles: OverlayCircle[];
  lines: OverlayLine[];
}

export interface VehicleGuide {
  angle: VehicleAngle;
  label: string;
  /** Legacy single-path silhouette; used when overlayShape is absent */
  silhouettePath: string;
  /** Rich multi-element shape from production SVG */
  overlayShape?: VehicleOverlayShape;
  aspectRatio: '4:3' | '1:1';
  instructions: string;
}
```

### Step 2 — Update `angles.ts` — driver-side entry

In `src/features/vehicle-guides/data/angles.ts`, update the `driver-side` entry.
The shape data is taken directly from `~/Downloads/vehicle-shape.svg` (viewBox 1000×400):

```typescript
  'driver-side': {
    angle: 'driver-side',
    label: 'Driver Side',
    // Legacy path kept for TS compatibility
    silhouettePath:
      'M 20 220 L 20 150 Q 50 80 120 70 L 280 70 Q 350 80 380 150 L 380 220 Z',
    aspectRatio: '4:3',
    instructions: 'Centre the full side profile. All four wheels visible.',
    overlayShape: {
      viewBox: { width: 1000, height: 400 },
      paths: [
        {
          // Main body outline with integrated wheel arches
          d: 'M 105 290 L 85 285 C 75 280, 72 260, 78 235 L 92 185 C 98 168, 115 160, 145 155 L 255 142 L 365 82 C 395 68, 435 65, 515 65 C 595 65, 645 75, 715 135 L 855 158 C 895 165, 918 182, 924 215 L 930 258 C 932 276, 922 288, 902 290 L 835 290 A 68 68 0 0 0 699 290 L 301 290 A 68 68 0 0 0 165 290 Z',
          strokeWidth: 4,
        },
        {
          // Greenhouse / window area
          d: 'M 300 144 L 382 92 C 405 80, 445 78, 510 78 C 575 78, 615 86, 668 138 Z',
          strokeWidth: 2.5,
          opacity: 0.75,
        },
      ],
      circles: [
        // Front wheel — outer ring
        { cx: 233, cy: 290, r: 54, strokeWidth: 3.5 },
        // Front wheel — inner hub (dashed)
        { cx: 233, cy: 290, r: 22, strokeWidth: 2, dashed: true },
        // Rear wheel — outer ring
        { cx: 767, cy: 290, r: 54, strokeWidth: 3.5 },
        // Rear wheel — inner hub (dashed)
        { cx: 767, cy: 290, r: 22, strokeWidth: 2, dashed: true },
      ],
      lines: [
        // B-pillar
        { x1: 495, y1: 78, x2: 490, y2: 142, strokeWidth: 2.5, opacity: 0.75 },
        // Ground plane dashed baseline
        { x1: 40, y1: 340, x2: 960, y2: 340, strokeWidth: 2, opacity: 0.6, dashed: [12, 8] },
      ],
    },
  },
```

### Step 3 — Verify TypeScript
```bash
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -30
```
Expected: zero errors.

### Step 4 — Commit
```bash
git add src/features/vehicle-guides/types.ts src/features/vehicle-guides/data/angles.ts
git commit -m "feat: extend VehicleGuide with production SVG shape data for driver-side"
```

---

## Task 4 — Update `VehicleOverlay` to render multi-element shape with detection-reactive colour

**Spec:**
- Accept a new optional prop `detectionConfidence?: SharedValue<number>`.
- When `overlayShape` is present on the guide, render paths, circles, and lines from it instead of the legacy single `<Path>`.
- Derive stroke colour on the UI thread: below threshold = `#00E5FF` (cyan), at/above = `#00FF88` (green). Animate smoothly using Reanimated's `interpolateColor`.
- Scale/translate the shape to fit the screen (maintain aspect ratio, centre vertically).
- When `overlayShape` is absent, fall back to the existing single-path rendering (no regression for other guides).

**Files:**
- Modify: `src/features/vehicle-guides/components/VehicleOverlay.tsx`

### Step 1 — Rewrite VehicleOverlay

```typescript
import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  Canvas,
  Path,
  Circle,
  Line,
  Group,
  DashPathEffect,
  Skia,
} from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import { interpolateColor } from 'react-native-reanimated';
import { useSettingsStore } from '@store/index';
import type { VehicleGuide } from '../types';
import type { SharedValue } from 'react-native-reanimated';
import { GridLines } from './GridLines';
import { HorizonIndicator } from './HorizonIndicator';

const DETECTION_THRESHOLD = 0.55;
const COLOR_IDLE    = '#00E5FF'; // cyan
const COLOR_LOCKED  = '#00FF88'; // green

interface VehicleOverlayProps {
  guide: VehicleGuide;
  pitch: SharedValue<number>;
  roll: SharedValue<number>;
  detectionConfidence?: SharedValue<number>;
}

export function VehicleOverlay({
  guide,
  pitch,
  roll,
  detectionConfidence,
}: VehicleOverlayProps) {
  const { width, height } = useWindowDimensions();
  const showGrid = useSettingsStore((s) => s.showGrid);
  const showSilhouette = useSettingsStore((s) => s.showSilhouette);
  const showHorizonLevel = useSettingsStore((s) => s.showHorizonLevel);

  // Colour interpolated on UI thread from cyan → green as confidence rises
  const shapeColor = useDerivedValue(() => {
    const conf = detectionConfidence?.value ?? 0;
    // 0 → cyan, 1 → green; threshold creates a step feel
    const t = conf >= DETECTION_THRESHOLD ? 1 : conf / DETECTION_THRESHOLD;
    return interpolateColor(t, [0, 1], [COLOR_IDLE, COLOR_LOCKED]);
  });

  // Transform: scale the guide's viewBox to fit screen width, centre vertically
  const transform = useDerivedValue(() => {
    const shape = guide.overlayShape;
    if (shape == null) return [];
    const scale = width / shape.viewBox.width;
    const scaledHeight = shape.viewBox.height * scale;
    const ty = (height - scaledHeight) / 2;
    return [{ translateY: ty }, { scale }] as const;
  });

  const { overlayShape } = guide;

  return (
    <Canvas style={[StyleSheet.absoluteFill, styles.canvas]} pointerEvents="none">
      {showGrid && <GridLines width={width} height={height} />}

      {showSilhouette && (
        <>
          {overlayShape != null ? (
            // Rich multi-element shape (production SVG)
            <Group transform={transform}>
              {overlayShape.paths.map((p, i) => (
                <Path
                  key={`p-${i}`}
                  path={p.d}
                  color={shapeColor}
                  style="stroke"
                  strokeWidth={p.strokeWidth}
                  strokeCap="round"
                  strokeJoin="round"
                  opacity={p.opacity ?? 1}
                />
              ))}
              {overlayShape.circles.map((c, i) =>
                c.dashed ? (
                  <Circle
                    key={`c-${i}`}
                    cx={c.cx}
                    cy={c.cy}
                    r={c.r}
                    color={shapeColor}
                    style="stroke"
                    strokeWidth={c.strokeWidth}
                    opacity={c.opacity ?? 1}
                  >
                    <DashPathEffect intervals={[6, 6]} />
                  </Circle>
                ) : (
                  <Circle
                    key={`c-${i}`}
                    cx={c.cx}
                    cy={c.cy}
                    r={c.r}
                    color={shapeColor}
                    style="stroke"
                    strokeWidth={c.strokeWidth}
                    opacity={c.opacity ?? 1}
                  />
                ),
              )}
              {overlayShape.lines.map((l, i) =>
                l.dashed != null ? (
                  <Line
                    key={`l-${i}`}
                    p1={{ x: l.x1, y: l.y1 }}
                    p2={{ x: l.x2, y: l.y2 }}
                    color={shapeColor}
                    strokeWidth={l.strokeWidth}
                    opacity={l.opacity ?? 1}
                  >
                    <DashPathEffect intervals={l.dashed} />
                  </Line>
                ) : (
                  <Line
                    key={`l-${i}`}
                    p1={{ x: l.x1, y: l.y1 }}
                    p2={{ x: l.x2, y: l.y2 }}
                    color={shapeColor}
                    strokeWidth={l.strokeWidth}
                    opacity={l.opacity ?? 1}
                  />
                ),
              )}
            </Group>
          ) : (
            // Legacy single-path fallback
            <Path
              path={guide.silhouettePath}
              color="rgba(255,255,255,0.15)"
              style="stroke"
              strokeWidth={1.5}
            />
          )}
        </>
      )}

      {showHorizonLevel && (
        <HorizonIndicator width={width} height={height} roll={roll} />
      )}
    </Canvas>
  );
}

const styles = StyleSheet.create({
  canvas: { zIndex: 10 },
});
```

> **Note on `useDerivedValue` with `transform`:** The `transform` derived value is used inside `<Group transform={transform}>`. Skia's `Group` accepts a `SharedValue<SkMatrix | Transform2d[]>`. The array form with `[{ translateY }, { scale }]` is valid. If the compiler complains about type, cast: `transform as SharedValue<any>`.

### Step 2 — Verify (hot-reload)
Hot-reload restart:
```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```
Navigate to any screen that renders `CameraScreen` (which uses `VehicleOverlay`). Confirm the guide renders without crash.

### Step 3 — Commit
```bash
git add src/features/vehicle-guides/components/VehicleOverlay.tsx
git commit -m "feat: render production SVG shape in VehicleOverlay with detection-reactive colour"
```

---

## Task 5 — Refactor `RecordScreen`: circular button, VehicleOverlay, preview navigation

**Spec:**
- Remove the rectangular bottom bar + text CTA.
- Replace with a single circular button at bottom-centre:
  - `idle`: 60px gray translucent ring (non-interactive)
  - `vehicle-detected`: 72px white filled circle, tap = START
  - `recording`: 72px red filled circle + 16px white square inside, tap = STOP
  - `stopping`: 72px gray circle, disabled
- Add `VehicleOverlay` with `VEHICLE_GUIDES['driver-side']` and `detectionConfidence` SharedValue.
- Remove the existing `router.back()` on `'complete'`; instead navigate to `/(app)/preview` with the latest video path.
- Remove the top-bar "model loading" pill (keep the ✕ back button).

**Files:**
- Modify: `src/features/recording/components/RecordScreen.tsx`

### Step 1 — Full replacement

```typescript
import React, { useRef, useEffect, useCallback } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
} from 'react-native';
import { Camera } from 'react-native-vision-camera';
import { router } from 'expo-router';
import { useSharedValue } from 'react-native-reanimated';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useVehicleDetection } from '../hooks/useVehicleDetection';
import { useVideoRecorder } from '../hooks/useVideoRecorder';
import { RecordingOverlay } from './RecordingOverlay';
import { VehicleOverlay } from '@features/vehicle-guides/components/VehicleOverlay';
import { VEHICLE_GUIDES } from '@features/vehicle-guides/data/angles';
import { useRecordingStore } from '@store/index';
import { Colors } from '@shared/ui';

const GUIDE = VEHICLE_GUIDES['driver-side']!;

export function RecordScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);

  const status = useRecordingStore((s) => s.status);
  const setStatus = useRecordingStore((s) => s.setStatus);
  const detectionConfidence = useRecordingStore((s) => s.currentVehicleDetectionConfidence);
  const latestSensorSample = useRecordingStore((s) => s.latestSensorSample);
  const latestVideoPath = useRecordingStore((s) => s.latestVideoPath);

  const { frameProcessor, detectionBBox } = useVehicleDetection();
  const { startRecording, stopRecording } = useVideoRecorder(cameraRef);

  // SharedValues for Skia overlays (UI thread)
  const vibrationMagnitude = useSharedValue(0);
  const elapsedSeconds = useSharedValue(0);
  const detectionConfidenceSV = useSharedValue(0);
  const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Sync vibration from Zustand → SharedValue
  useEffect(() => {
    if (latestSensorSample != null) {
      vibrationMagnitude.value = latestSensorSample.vibrationMagnitude;
    }
  }, [latestSensorSample, vibrationMagnitude]);

  // Sync detection confidence from Zustand → SharedValue (for colour transition)
  useEffect(() => {
    detectionConfidenceSV.value = detectionConfidence;
  }, [detectionConfidence, detectionConfidenceSV]);

  // Drive elapsed timer
  useEffect(() => {
    if (status === 'recording') {
      elapsedSeconds.value = 0;
      elapsedIntervalRef.current = setInterval(() => {
        elapsedSeconds.value += 1;
      }, 1000);
    } else {
      if (elapsedIntervalRef.current != null) {
        clearInterval(elapsedIntervalRef.current);
        elapsedIntervalRef.current = null;
      }
    }
    return () => {
      if (elapsedIntervalRef.current != null) {
        clearInterval(elapsedIntervalRef.current);
        elapsedIntervalRef.current = null;
      }
    };
  }, [status, elapsedSeconds]);

  // Update detection status
  useEffect(() => {
    if (status === 'idle' || status === 'vehicle-detected') {
      setStatus(detectionConfidence >= 0.55 ? 'vehicle-detected' : 'idle');
    }
  }, [detectionConfidence, status, setStatus]);

  // Navigate to preview when recording is saved
  useEffect(() => {
    if (status === 'complete' && latestVideoPath != null) {
      setStatus('idle');
      router.replace({
        pathname: '/(app)/preview',
        params: { videoPath: latestVideoPath, mode: 'preview' },
      });
    }
  }, [status, latestVideoPath, setStatus]);

  const handleCTA = useCallback(() => {
    if (status === 'vehicle-detected') startRecording();
    else if (status === 'recording') void stopRecording();
  }, [status, startRecording, stopRecording]);

  if (device == null) return null;

  const ctaEnabled = status === 'vehicle-detected' || status === 'recording';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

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
        videoStabilizationMode="auto"
      />

      {/* Guide silhouette — colour-reactive */}
      <VehicleOverlay
        guide={GUIDE}
        pitch={useSharedValue(0)}
        roll={useSharedValue(0)}
        detectionConfidence={detectionConfidenceSV}
      />

      {/* Shaking bar + recording ring */}
      <RecordingOverlay
        detectionBBox={detectionBBox}
        vibrationMagnitude={vibrationMagnitude}
        elapsedSeconds={elapsedSeconds}
      />

      {/* Top bar */}
      <SafeAreaView style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <View style={styles.backInner} />
        </TouchableOpacity>
      </SafeAreaView>

      {/* Circular CTA */}
      <View style={styles.ctaArea}>
        <TouchableOpacity
          onPress={handleCTA}
          disabled={!ctaEnabled}
          activeOpacity={0.75}
          style={[
            styles.ctaButton,
            status === 'idle' && styles.ctaIdle,
            status === 'vehicle-detected' && styles.ctaReady,
            status === 'recording' && styles.ctaRecording,
            (status === 'stopping' || status === 'complete') && styles.ctaStopping,
          ]}
        >
          {status === 'recording' && <View style={styles.stopIcon} />}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const CTA_SIZE = 72;
const CTA_IDLE_SIZE = 52;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },

  // Top bar
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
    zIndex: 30,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // ✕ drawn with two white pseudo-bars using a rotated View pair is complex;
  // use a simple white cross via two absolutely positioned thin rects:
  backInner: {
    width: 12,
    height: 12,
    // Using Unicode ✕ via a Text child is simpler — see note below
  },

  // Circular CTA area
  ctaArea: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  ctaButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: CTA_SIZE / 2,
  },
  ctaIdle: {
    width: CTA_IDLE_SIZE,
    height: CTA_IDLE_SIZE,
    borderRadius: CTA_IDLE_SIZE / 2,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  ctaReady: {
    width: CTA_SIZE,
    height: CTA_SIZE,
    backgroundColor: '#FFFFFF',
  },
  ctaRecording: {
    width: CTA_SIZE,
    height: CTA_SIZE,
    backgroundColor: '#FF3B30',
  },
  ctaStopping: {
    width: CTA_SIZE,
    height: CTA_SIZE,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  stopIcon: {
    width: 18,
    height: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
});
```

> **Note on back button:** Replace `<View style={styles.backInner} />` with `<Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>✕</Text>` (import `Text` from react-native). Remove the `backInner` style.

> **Note on `useSharedValue(0)` inline in JSX:** `useSharedValue(0)` is a hook and must NOT be called inline in JSX. For pitch/roll (unused in record mode but required by VehicleOverlay's prop type), declare them at the top of the component alongside `detectionConfidenceSV`:
> ```tsx
> const pitchSV = useSharedValue(0);
> const rollSV = useSharedValue(0);
> ```
> Then pass `pitch={pitchSV}` and `roll={rollSV}`.

### Step 2 — Verify on device (hot-reload)
```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```
Navigate to Record screen. Confirm:
- [ ] Vehicle silhouette renders in cyan
- [ ] Silhouette turns green when a vehicle fills the frame (confidence ≥ 0.55)
- [ ] Circular button appears as a small ring when idle
- [ ] Button grows to white circle when silhouette turns green
- [ ] Button turns red + shows square when recording

### Step 3 — Commit
```bash
git add src/features/recording/components/RecordScreen.tsx
git commit -m "feat: circular record button, VehicleOverlay with detection colour, preview navigation"
```

---

## Task 6 — Wire `useVideoRecorder` to store `latestVideoPath`

**Spec:**
- After saving the recording sidecar, store the video path in `recordingStore.latestVideoPath` before calling `setStatus('complete')`.
- VisionCamera returns a local path without `file://` prefix on Android. Normalise to `file://` for `expo-video`.
- On error, do NOT set `latestVideoPath`.

**Files:**
- Modify: `src/features/recording/hooks/useVideoRecorder.ts`

### Step 1 — Add `setLatestVideoPath` and normalise URI

In `useVideoRecorder.ts`, add inside the hook:
```typescript
  const setLatestVideoPath = useRecordingStore((s) => s.setLatestVideoPath);
```

In `onRecordingFinished`, after `addSavedRecording(...)` and before `setStatus('complete')`:
```typescript
        // Normalise to file:// URI for expo-video (Android returns bare paths)
        const videoUri = video.path.startsWith('file://')
          ? video.path
          : `file://${video.path}`;
        setLatestVideoPath(videoUri);

        setStatus('complete');
```

Also add `setLatestVideoPath` to the dependency array of `useCallback`.

### Step 2 — Verify TypeScript
```bash
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -20
```

### Step 3 — Commit
```bash
git add src/features/recording/hooks/useVideoRecorder.ts
git commit -m "fix: store normalised video URI in recording store for preview navigation"
```

---

## Task 7 — Create `VideoPreviewScreen` and register `/preview` route

**Spec:**
- Full-screen video player using `expo-video`.
- Accepts `videoPath` (string URI) and `mode` (`'preview'` | `'review'`) via expo-router search params.
- In `'preview'` mode: shows "Done" (white circular check) and "Delete" (red ring trash) buttons. "Done" navigates to `/(app)/review`. "Delete" deletes the file from disk, removes the matching entry from `savedRecordings`, then navigates to `/(app)/menu`.
- In `'review'` mode: shows only "Back" button.
- Video autoplays and loops.
- If `videoPath` is null/missing, show an error state and a back button.

**Files:**
- Create: `src/features/recording/components/VideoPreviewScreen.tsx`
- Create: `app/(app)/preview.tsx`
- Modify: `app/(app)/_layout.tsx`

### Step 1 — Create `VideoPreviewScreen`

Create `src/features/recording/components/VideoPreviewScreen.tsx`:
```typescript
import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import { useRecordingStore } from '@store/index';

export function VideoPreviewScreen() {
  const { videoPath, mode } = useLocalSearchParams<{
    videoPath: string;
    mode: 'preview' | 'review';
  }>();

  const removeRecording = useRecordingStore((s) =>
    (id: string) => s.savedRecordings.filter((r) => r.videoPath !== videoPath)
  );
  const savedRecordings = useRecordingStore((s) => s.savedRecordings);
  // We need direct store access to mutate; use the store's internal setter if available,
  // or add a removeRecording action (see note below).
  const setSavedRecordings = useRecordingStore.getState;

  const player = useVideoPlayer(
    videoPath != null ? { uri: videoPath } : null,
    (p) => {
      p.loop = true;
      p.play();
    },
  );

  const handleDone = useCallback(() => {
    router.replace('/(app)/review');
  }, []);

  const handleDelete = useCallback(async () => {
    if (videoPath == null) return;
    // Delete video file
    try {
      await FileSystem.deleteAsync(videoPath, { idempotent: true });
    } catch {
      // If file already gone, proceed
    }
    // Remove from store
    const store = useRecordingStore.getState();
    const remaining = store.savedRecordings.filter((r) => r.videoPath !== videoPath);
    store.setSavedRecordings(remaining);
    router.replace('/(app)/menu');
  }, [videoPath]);

  if (videoPath == null) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>No video to display.</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
      />

      {/* Top — back / close */}
      <SafeAreaView style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>✕</Text>
        </TouchableOpacity>
      </SafeAreaView>

      {/* Bottom actions */}
      {mode === 'preview' ? (
        <View style={styles.bottomBar}>
          {/* Delete */}
          <TouchableOpacity
            onPress={handleDelete}
            style={[styles.actionBtn, styles.actionBtnDanger]}
          >
            <Text style={styles.actionBtnTextDanger}>🗑</Text>
          </TouchableOpacity>

          {/* Done / Keep */}
          <TouchableOpacity
            onPress={handleDone}
            style={[styles.actionBtn, styles.actionBtnPrimary]}
          >
            <Text style={styles.actionBtnTextPrimary}>✓</Text>
          </TouchableOpacity>
        </View>
      ) : (
        // Review mode — just the top back button is enough
        null
      )}
    </View>
  );
}

const BTN = 64;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  error: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  errorText: { color: '#555', fontSize: 14 },
  backBtn: { padding: 12 },
  backBtnText: { color: '#fff', fontSize: 16 },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
    zIndex: 30,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },

  bottomBar: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 48,
    alignItems: 'center',
  },
  actionBtn: {
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDanger: {
    borderWidth: 2,
    borderColor: '#FF3B30',
    backgroundColor: 'rgba(255,59,48,0.1)',
  },
  actionBtnPrimary: {
    backgroundColor: '#FFFFFF',
  },
  actionBtnTextDanger: { fontSize: 20 },
  actionBtnTextPrimary: { fontSize: 22, fontWeight: '800', color: '#000' },
});
```

> **Note on `setSavedRecordings`:** The current `recordingStore` doesn't have a `setSavedRecordings` action. Add it to `recordingStore.ts`:
> ```typescript
>   setSavedRecordings: (recordings: SavedRecording[]) => void;
>   // in create body:
>   setSavedRecordings: (recordings) => set({ savedRecordings: recordings }),
> ```
> Then use `store.setSavedRecordings(remaining)` in `handleDelete`.

### Step 2 — Create route file

Create `app/(app)/preview.tsx`:
```typescript
export { VideoPreviewScreen as default } from '@features/recording/components/VideoPreviewScreen';
```

### Step 3 — Register in layout

In `app/(app)/_layout.tsx`, add the preview screen to the Stack:
```typescript
import { Stack } from 'expo-router';

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="menu" />
      <Stack.Screen name="record" options={{ animation: 'fade' }} />
      <Stack.Screen name="review" />
      <Stack.Screen name="preview" options={{ animation: 'fade' }} />
    </Stack>
  );
}
```

### Step 4 — Add `setSavedRecordings` to recording store

In `src/store/recordingStore.ts`, add to interface and create body (as noted above).

### Step 5 — Verify TypeScript
```bash
~/.nvm/versions/node/v22.15.0/bin/node ~/.nvm/versions/node/v22.15.0/bin/npx tsc --noEmit 2>&1 | head -30
```

### Step 6 — Verify on device (hot-reload, no rebuild needed)
```bash
/Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am force-stop com.senna.vehiclecapture && sleep 2 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX reverse tcp:8081 tcp:8081 && /Users/E67244/Library/Android/sdk/platform-tools/adb -s RFCX11DEFAX shell am start -n com.senna.vehiclecapture/.MainActivity
```
Test flow:
- [ ] Record a short clip → recording stops → preview screen opens automatically
- [ ] Video autoplays full-screen
- [ ] "✓" Done → navigates to review screen
- [ ] Record again → "🗑" Delete → video removed from list → navigates to menu

### Step 7 — Commit
```bash
git add src/features/recording/components/VideoPreviewScreen.tsx \
        app/(app)/preview.tsx \
        app/(app)/_layout.tsx \
        src/store/recordingStore.ts
git commit -m "feat: VideoPreviewScreen with expo-video, post-recording review and discard flow"
```

---

## Task 8 — Update `ReviewScreen` to play recordings

**Spec:**
- Tapping any recording in the list navigates to the preview screen in `'review'` mode.
- The video URI must be normalised to `file://` (same logic as Task 6) in case old entries were saved without the prefix.

**Files:**
- Modify: `src/features/recording/components/ReviewScreen.tsx`

### Step 1 — Add onPress to list items

In `ReviewScreen.tsx`, update `renderItem` to wrap the item in a `TouchableOpacity`:

```typescript
function renderItem({ item }: { item: SavedRecording }) {
  const handlePlay = () => {
    const videoUri = item.videoPath.startsWith('file://')
      ? item.videoPath
      : `file://${item.videoPath}`;
    router.push({
      pathname: '/(app)/preview',
      params: { videoPath: videoUri, mode: 'review' },
    });
  };

  return (
    <TouchableOpacity onPress={handlePlay} activeOpacity={0.7} style={styles.item}>
      <View style={styles.thumbnail}>
        <Text style={styles.thumbnailIcon}>▶</Text>
      </View>
      <View style={styles.itemInfo}>
        <Text style={styles.itemId} numberOfLines={1}>{item.id}</Text>
        <Text style={styles.itemMeta}>
          {new Date(item.createdAt).toLocaleString()} · {formatDuration(item.durationSeconds)}
        </Text>
        <Text style={styles.itemPath} numberOfLines={1}>{item.sidecarPath}</Text>
      </View>
    </TouchableOpacity>
  );
}
```

(The existing `<View style={styles.item}>` becomes `<TouchableOpacity style={styles.item}>` — replace only that outer wrapper.)

### Step 2 — Verify on device (hot-reload)
- [ ] Review screen shows saved recordings
- [ ] Tapping a recording opens the preview screen in review mode
- [ ] Video plays full-screen
- [ ] ✕ close returns to review list

### Step 3 — Commit
```bash
git add src/features/recording/components/ReviewScreen.tsx
git commit -m "feat: tap-to-play recordings from review list via preview screen"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-11-22-camera-ux-v2-plan.md` to implement this plan.
After execution, run `/essentials-check @ai_docs/2026-11-22-camera-ux-v2-plan.md` to verify.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `VehicleGuide.overlayShape` | `angles.ts` driver-side | Consumed by `VehicleOverlay.tsx` | Task 3 |
| `detectionConfidence` prop | `VehicleOverlay.tsx` | Passed from `RecordScreen.tsx` | Task 4 |
| `latestVideoPath` store field | `recordingStore.ts` | Set in `useVideoRecorder.ts` | Tasks 1 + 6 |
| `setSavedRecordings` action | `recordingStore.ts` | Used in `VideoPreviewScreen.tsx` | Tasks 1 + 7 |
| `/preview` route | `app/(app)/preview.tsx` | `app/(app)/_layout.tsx` Stack | Task 7 |
| `VideoPreviewScreen` | `src/.../VideoPreviewScreen.tsx` | `app/(app)/preview.tsx` default export | Task 7 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | `router.back()` on recording complete | `RecordScreen.tsx:79` | `router.replace('/(app)/preview')` | Task 5 | ☐ |
| 2 | Silhouette rendered as single white Path | `VehicleOverlay.tsx:28-32` | Multi-element Group with shapeColor | Task 4 | ☐ |
| 3 | `addSavedRecording` called in `onRecordingFinished` | `useVideoRecorder.ts:55` | Unchanged, still called before `setLatestVideoPath` | Task 6 | ☐ |
| 4 | `GridLines` + `HorizonIndicator` still rendered | `VehicleOverlay.tsx` | Same component, same guards | Task 4 | ☐ |
| 5 | Recording store shape unchanged | `recordingStore.ts` | Two new fields added, all existing selectors unchanged | Tasks 1+7 | ☐ |

### Contract Matrix
| Endpoint/Prop | Old Shape | New Shape | Breaking? | Plan Task |
|----------|-----------|-----------|-----------|-----------|
| `VehicleOverlay` props | `{guide, pitch, roll}` | `{guide, pitch, roll, detectionConfidence?}` | No (optional) | Task 4 |
| `RecordingStatus` | 5-value union | 6-value union (+ `'vehicle-detected'`) | No (additive) | Task 1 |
| `RecordingState` | 8 fields | 10 fields (+ `latestVideoPath`, `setSavedRecordings`) | No (additive) | Tasks 1+7 |
| `VehicleGuide` | `{angle, label, silhouettePath, aspectRatio, instructions}` | Same + `overlayShape?` | No (optional) | Task 3 |

### External Dependencies (Runtime)
| Dependency | Type | Endpoint/Connection | Auth Method | Integration Test Script | Verified? |
|------------|------|---------------------|-------------|-------------------------|-----------|
| `expo-video` | Native module (video playback) | Local `file://` URI | None | Smoke test: load a file URI and confirm `useVideoPlayer` doesn't throw | ☐ |
| `expo-file-system` | Native module (file delete) | Local filesystem | None | Already in use in app; `deleteAsync` verified by existing recording flow | ✓ |

### Credential Source Inventory
| Credential | Runtime Source | Path/Key | Rotation? | Verified in New Code |
|------------|---------------|----------|-----------|----------------------|
| None | — | — | — | — |
