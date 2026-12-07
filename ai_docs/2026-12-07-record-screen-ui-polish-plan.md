# Record Screen UI Polish Implementation Plan

> **For Claude:** Use `/essentials-execute` to implement this plan task-by-task.

**Goal:** Redesign the video capture screen into a professional, cohesive camera HUD with native-quality controls, a discoverable CTA, real-time feedback overlays, and a consistent design language.

**Architecture:** All changes are isolated to `src/features/recording/` and `src/shared/ui/tokens.ts`. The camera feed, gesture system, and state machine are untouched. Visual changes are layered on top via the existing Skia canvas (`RecordingOverlay`) and React Native views (`RecordScreen`). No new native modules; icons are drawn with View primitives to avoid a native rebuild.

**Tech Stack:** React Native 0.88 / Expo 58, `@shopify/react-native-skia` v2.14, `react-native-reanimated` v4, `react-native-gesture-handler`, Zustand, DM Sans + DM Mono fonts, existing design tokens.

**Wiring Manifest:**

| Component | Used in | Token source |
|-----------|---------|-------------|
| `CameraHUD` token group | `RecordScreen`, `RecordingOverlay`, `CameraSettingsPanel` | `src/shared/ui/tokens.ts` |
| `RecordingGuidanceText` | `RecordScreen` (currently unwired) | `src/features/recording/components/RecordingGuidanceText.tsx` |
| `HamburgerIcon` | `RecordScreen` top-bar settings button | inline View |
| Elapsed timer | `RecordingOverlay` Skia canvas | `elapsedSeconds` SharedValue |
| Walk-around progress arc | `RecordingOverlay` Skia canvas | `elapsedSeconds` SharedValue |
| CTA nested rings | `RecordScreen` ctaArea | Reanimated `useAnimatedStyle` |

**Regression Hotspots:**

| Behavior | File:line | Must preserve |
|----------|-----------|--------------|
| CTA dispatches `startRecording` / `stopRecording` | `RecordScreen.tsx:128-131` | Yes — only styles change |
| Idle → vehicle-detected status transition | `RecordScreen.tsx:112-115` | Yes — untouched |
| Landscape rotation wrapper | `RecordScreen.tsx:158-174` | Yes — controlsWrapperStyle logic untouched |
| `bottomSafePad` drive for CTA | `RecordScreen.tsx:256` | Yes — preserved, settings panel must use same value |
| `bboxOpacity` smoothing | `RecordingOverlay.tsx:64-69` | Yes — Skia Group opacity logic untouched |
| Stability meter `shakingFillY` / `shakingFillH` derived values | `RecordingOverlay.tsx:80-91` | Yes — only dimensions change |

---

## Professional Camera HUD Design Language

Before writing any code, understand the visual system:

### Color Palette (camera context — always dark background)
```
Background:   #000000 / rgba(10,10,10,1)
HUD primary:  rgba(255,255,255,0.90)   — labels, values
HUD dimmed:   rgba(255,255,255,0.45)   — secondary labels
HUD ghost:    rgba(255,255,255,0.12)   — track backgrounds
Accent blue:  #0EA5E9                  — active/selected (Colors.accent)
Recording:    #FF3B30                  — rec dot, stop icon
Success:      #10B981                  — vehicle detected, good stability
Warning:      #F59E0B                  — partial detection, moderate shake
Glass panel:  rgba(10,10,10,0.88) + 1px rgba(255,255,255,0.10) border
```

### CTA Button States (native camera ring design)
```
Idle:    outer ring 80px (2px, white@20%) + inner fill 50px (white@18%)
Ready:   outer ring 80px (2px, #10B981) + inner fill 60px (white solid)
Record:  outer ring 80px (2px, #FF3B30, pulsing) + inner rounded-square 32×32 (white)
Stop:    outer ring 80px (2px, white@12%) + inner fill 60px (white@12%)
```

### Typography in HUD
- All HUD labels: `FontFamily.monoMedium`, `11px`, `letterSpacing: 1.5`
- Timer / sensor values: `FontFamily.monoMedium`, `13-14px`
- Guidance text: `FontFamily.monoMedium`, `11px`, `letterSpacing: 2`

### Button Sizing
- Touch targets: minimum `44×44` (up from current `36×36`)
- Icon area inside button: `20×20`
- Background: `rgba(0,0,0,0.55)` + `1px rgba(255,255,255,0.14)` border + `borderRadius: 22`

---

## Task 1: Extend Design Tokens with `CameraHUD` Group

**Spec:**
- Add a `CameraHUD` constant to `tokens.ts` co-located with existing token groups.
- Covers all colors, sizes, and durations unique to the camera overlay.
- Zero impact on existing token consumers (additive change).

**Files:**
- Modify: `src/shared/ui/tokens.ts` (after `BannerVariant` block)
- Modify: `src/shared/ui/index.ts` (re-export `CameraHUD`)

**Step 1: Add token block to tokens.ts**

After the final `BannerVariant` export, append:

```typescript
// ─── CAMERA HUD ────────────────────────────────────────────────────────────────
// Colors, sizes, and timing for the full-screen recording overlay.
// These are always dark-on-dark regardless of app theme.
export const CameraHUD = {
  // Backgrounds
  glassBg:         'rgba(10,10,10,0.88)',
  glassHeavy:      'rgba(0,0,0,0.70)',

  // Icon / button chrome
  btnBg:           'rgba(0,0,0,0.55)',
  btnBorder:       'rgba(255,255,255,0.14)',
  btnBgActive:     'rgba(14,165,233,0.35)',
  btnBorderActive: '#0EA5E9',
  btnSize:         44,
  btnRadius:       22,

  // HUD text hierarchy
  textPrimary:     'rgba(255,255,255,0.90)',
  textDimmed:      'rgba(255,255,255,0.45)',
  textGhost:       'rgba(255,255,255,0.18)',

  // Skia track / fill
  trackBg:         'rgba(255,255,255,0.09)',
  meterWidth:      8,
  meterHeight:     150,
  meterX:          20,

  // CTA ring
  ctaOuterSize:    80,
  ctaOuterBorder:  2.5,
  ctaInnerIdle:    50,
  ctaInnerReady:   62,

  // Status colors (mirror tokens for use inside Skia)
  colorSuccess:    '#10B981',
  colorWarning:    '#F59E0B',
  colorDanger:     '#FF3B30',
  colorAccent:     '#0EA5E9',

  // Recording progress arc (60 s target walk-around)
  progressTarget:  60,
  progressArcRadius: 36,
} as const;
```

**Step 2: Re-export from index.ts**

Open `src/shared/ui/index.ts`, add `CameraHUD` to the exports.

**Step 3: Verify**

```bash
npx tsc --noEmit
```
Expected: no new errors.

**Step 4: Commit**
```bash
git add src/shared/ui/tokens.ts src/shared/ui/index.ts
git commit -m "feat(tokens): add CameraHUD design token group for recording overlay"
```

---

## Task 2: Professional Top-Bar Buttons (View-based icons, no native rebuild)

**Spec:**
- Replace `✕` Text with a proper X drawn using two rotated `View` bars (crisp on all OEMs).
- Replace `⚙` Text with a 3-line hamburger icon drawn using `View` bars.
- Increase touch target to `44×44` (up from `36×36`).
- Add a subtle border using `CameraHUD.btnBorder`.
- Active state (settings open): blue tint border + bg.

**Files:**
- Modify: `src/features/recording/components/RecordScreen.tsx`
  - Add two small helper components: `CloseIcon` and `MenuIcon` (inline, not separate files — used once each)

**Step 1: Add icon helpers inside RecordScreen.tsx (before the component function)**

```typescript
// ─── Inline icon helpers — View-based, no font dependency ───────────────────
function CloseIcon() {
  return (
    <View style={{ width: 16, height: 16 }}>
      <View style={closeBar} />
      <View style={[closeBar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}
const closeBar: ViewStyle = {
  position: 'absolute',
  top: 7,
  left: 0,
  right: 0,
  height: 2,
  borderRadius: 1,
  backgroundColor: 'rgba(255,255,255,0.90)',
  transform: [{ rotate: '45deg' }],
};

function MenuIcon() {
  return (
    <View style={{ width: 16, height: 12, justifyContent: 'space-between' }}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={{
            height: 1.5,
            borderRadius: 1,
            backgroundColor: 'rgba(255,255,255,0.90)',
          }}
        />
      ))}
    </View>
  );
}
```

**Step 2: Update topButton styles**

Replace the existing `topButton`, `topButtonActive`, `topButtonText` styles with:

```typescript
topButton: {
  width: CameraHUD.btnSize,
  height: CameraHUD.btnSize,
  borderRadius: CameraHUD.btnRadius,
  backgroundColor: CameraHUD.btnBg,
  borderWidth: 1,
  borderColor: CameraHUD.btnBorder,
  alignItems: 'center',
  justifyContent: 'center',
},
topButtonActive: {
  backgroundColor: CameraHUD.btnBgActive,
  borderColor: CameraHUD.btnBorderActive,
},
```

Remove `topButtonText` entirely.

**Step 3: Replace Text children in top bar**

```tsx
// Close button
<TouchableOpacity onPress={() => router.back()} style={styles.topButton}>
  <CloseIcon />
</TouchableOpacity>

// Settings button
{status !== 'recording' && (
  <TouchableOpacity
    onPress={() => setSettingsVisible((v) => !v)}
    style={[styles.topButton, settingsVisible && styles.topButtonActive]}
  >
    <MenuIcon />
  </TouchableOpacity>
)}
```

**Step 4: Add CameraHUD import**

```typescript
import { CameraHUD } from '@shared/ui/tokens';
```

**Step 5: Verify**
```bash
npx tsc --noEmit
```

**Step 6: Commit**
```bash
git add src/features/recording/components/RecordScreen.tsx
git commit -m "feat(recording): replace emoji icons with clean View-based HUD buttons"
```

---

## Task 3: Redesign CTA Button — Nested Ring States

**Spec:**
- Native-camera–style nested ring: outer ring (stroke only) + inner disc (fill).
- Each status changes the ring color and inner disc size/color.
- Smooth size/opacity transitions via `useAnimatedStyle` + `withSpring`.
- Zero change to `handleCTA` logic — only styles change.
- The outer ring is a fixed 80px circle with just a border. The inner disc scales.

**Files:**
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Replace static CTA JSX with animated version**

Inside `RecordScreen`, add animated style hooks after the existing `useEffect` blocks:

```typescript
import Animated, {
  useSharedValue, useAnimatedProps, useAnimatedStyle, withSpring, withTiming,
} from 'react-native-reanimated';

// --- CTA animation ---
const ctaInnerScale = useSharedValue(CameraHUD.ctaInnerIdle / CameraHUD.ctaInnerReady);
const ctaInnerOpacity = useSharedValue(0.18);

useEffect(() => {
  if (status === 'vehicle-detected') {
    ctaInnerScale.value = withSpring(1, { damping: 14, stiffness: 160 });
    ctaInnerOpacity.value = withTiming(1, { duration: 200 });
  } else if (status === 'recording') {
    ctaInnerScale.value = withSpring(0.82, { damping: 14, stiffness: 160 });
    ctaInnerOpacity.value = withTiming(1, { duration: 150 });
  } else {
    ctaInnerScale.value = withSpring(
      CameraHUD.ctaInnerIdle / CameraHUD.ctaInnerReady,
      { damping: 14, stiffness: 160 },
    );
    ctaInnerOpacity.value = withTiming(0.18, { duration: 250 });
  }
}, [status, ctaInnerScale, ctaInnerOpacity]);

const animatedInnerStyle = useAnimatedStyle(() => ({
  transform: [{ scale: ctaInnerScale.value }],
  opacity: ctaInnerOpacity.value,
}));
```

**Step 2: Replace CTA JSX**

```tsx
{/* CTA button — always at physical bottom of phone */}
<View style={[styles.ctaArea, { bottom: bottomSafePad + 24 }]}>
  {/* Outer ring */}
  <TouchableOpacity
    onPress={handleCTA}
    disabled={!ctaEnabled}
    activeOpacity={0.8}
    style={[
      styles.ctaOuter,
      status === 'vehicle-detected' && styles.ctaOuterReady,
      status === 'recording' && styles.ctaOuterRecording,
    ]}
  >
    {/* Inner disc */}
    <Animated.View
      style={[
        styles.ctaInner,
        status === 'recording' && styles.ctaInnerRecording,
        animatedInnerStyle,
      ]}
    >
      {/* Stop icon — white square inside the red disc */}
      {status === 'recording' && <View style={styles.stopIcon} />}
    </Animated.View>
  </TouchableOpacity>
</View>
```

**Step 3: Replace CTA-related styles**

Remove: `ctaButton`, `ctaIdle`, `ctaReady`, `ctaRecording`, `ctaStopping`, `stopIcon`

Add:

```typescript
// CTA outer ring (always present — provides touch target)
ctaOuter: {
  width: CameraHUD.ctaOuterSize,
  height: CameraHUD.ctaOuterSize,
  borderRadius: CameraHUD.ctaOuterSize / 2,
  borderWidth: CameraHUD.ctaOuterBorder,
  borderColor: 'rgba(255,255,255,0.22)',
  alignItems: 'center',
  justifyContent: 'center',
},
ctaOuterReady: {
  borderColor: CameraHUD.colorSuccess,
},
ctaOuterRecording: {
  borderColor: CameraHUD.colorDanger,
},

// CTA inner disc
ctaInner: {
  width: CameraHUD.ctaInnerReady,
  height: CameraHUD.ctaInnerReady,
  borderRadius: CameraHUD.ctaInnerReady / 2,
  backgroundColor: '#FFFFFF',
  alignItems: 'center',
  justifyContent: 'center',
},
ctaInnerRecording: {
  backgroundColor: CameraHUD.colorDanger,
},

// Stop icon inside recording disc
stopIcon: {
  width: 20,
  height: 20,
  borderRadius: 4,
  backgroundColor: '#FFFFFF',
},
```

**Step 4: Verify**
```bash
npx tsc --noEmit
```

**Step 5: Visual smoke test**
```bash
make run
```
Navigate to record screen. Confirm:
- Idle: faint ring with small white disc visible
- After pointing at a vehicle: ring turns green, inner disc grows to full size
- Tap to record: ring turns red, inner becomes red with white square stop icon

**Step 6: Commit**
```bash
git add src/features/recording/components/RecordScreen.tsx
git commit -m "feat(recording): redesign CTA as animated nested-ring (native camera style)"
```

---

## Task 4: Wire RecordingGuidanceText Into RecordScreen

**Spec:**
- `RecordingGuidanceText` exists and is complete but never imported in `RecordScreen`.
- It needs `status`, `detectionConfidence` (JS value, not SharedValue), and `lateralFitScoreJS`.
- Position it between the VehicleOverlay and the RecordingOverlay (zIndex 21).
- `lateralFitScoreJS`: for now, derive it from `detectionConfidence` directly (pending real lateral-fit score computation). Use a placeholder `1.0` until the bbox-based score is wired.

**Files:**
- Modify: `src/features/recording/components/RecordScreen.tsx`

**Step 1: Import the component**

```typescript
import { RecordingGuidanceText } from './RecordingGuidanceText';
```

**Step 2: Add JSX after `{showGuide && <VehicleOverlay ... />}` block**

```tsx
{/* Guidance pill — only visible during idle/detected, hides once recording */}
{showGuide && (
  <RecordingGuidanceText
    status={status}
    detectionConfidence={detectionConfidence}
    lateralFitScoreJS={1.0}
  />
)}
```

**Step 3: Verify**
```bash
npx tsc --noEmit
```

**Step 4: Visual smoke test**
```bash
make run
```
Confirm that "POSITION VEHICLE SIDE IN FRAME" text pill appears at top of frame when pointing at an empty scene, transitions to "ADJUST ANGLE" / "ALIGNED — TAP START RECORDING" as a vehicle comes into frame.

**Step 5: Commit**
```bash
git add src/features/recording/components/RecordScreen.tsx
git commit -m "feat(recording): wire RecordingGuidanceText into RecordScreen"
```

---

## Task 5: Elapsed Timer in RecordingOverlay

**Spec:**
- Render `MM:SS` timer text in the Skia canvas next to the recording dot, top-right corner.
- Visible only when `status === 'recording'`.
- Font: `DMMono_500Medium` at 13px, white.
- Position: left of the recording ring, same vertical center.
- Use the existing `elapsedSeconds` SharedValue.
- Skia `Text` requires a loaded font — use `useFont` from Skia with the DM Mono font file.
- DM Mono font asset: Expo Google Fonts loads it at runtime; for Skia we need to load the font file from the bundle. Use `require` path to the font asset in `node_modules`.

**Important:** Skia `<Text>` on the canvas needs a `SkFont` object via `useFont`. If font loading is complex (font asset path resolution is brittle in bare workflows), fall back to a React Native `<Text>` node rendered at the same position using absolute positioning outside the Canvas. The fallback approach is simpler, fully reliable, and preferred.

**Use the React Native fallback approach (simpler, more reliable).**

**Files:**
- Modify: `src/features/recording/components/RecordingOverlay.tsx`

**Step 1: Add a `useTimerText` helper hook inside RecordingOverlay.tsx**

```typescript
// Derives a formatted MM:SS string from the elapsedSeconds SharedValue.
// Returns a React state string — updated via useAnimatedReaction on JS thread.
function useTimerText(elapsedSeconds: SharedValue<number>): string {
  const [text, setText] = React.useState('00:00');
  useAnimatedReaction(
    () => Math.floor(elapsedSeconds.value),
    (secs) => {
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      runOnJS(setText)(formatted);
    },
  );
  return text;
}
```

Import `runOnJS` from `react-native-reanimated`.

**Step 2: Add timer state to RecordingOverlay component body**

```typescript
const timerText = useTimerText(elapsedSeconds);
```

**Step 3: Add timer Text node after the Canvas — absolutely positioned**

```tsx
return (
  <>
    <Canvas style={[StyleSheet.absoluteFill, styles.canvas]} pointerEvents="none">
      {/* ... existing Skia elements ... */}
    </Canvas>

    {/* Recording timer — React Native Text outside Canvas for reliable font rendering */}
    {ringVisible && (
      <View style={[styles.timerContainer, { right: 40 + 28 + 10, top: 36 }]} pointerEvents="none">
        <Text style={styles.timerText}>{timerText}</Text>
      </View>
    )}
  </>
);
```

(The `right` value positions it to the left of the recording ring at `cx={width-40}`, offset by ring radius + gap.)

Actually, since `width` isn't accessible outside the Canvas return, restructure: put the timer position as:
```tsx
<View style={styles.timerContainer} pointerEvents="none">
  <Text style={styles.timerText}>{timerText}</Text>
</View>
```

With style:
```typescript
timerContainer: {
  position: 'absolute',
  right: 76,     // 40 (ring cx from right) + 28 (ring radius) + 8 (gap)
  top: 36,
  justifyContent: 'center',
  alignItems: 'flex-end',
},
timerText: {
  color: 'rgba(255,255,255,0.90)',
  fontFamily: FontFamily.monoMedium,
  fontSize: 14,
  letterSpacing: 1,
},
```

Import `FontFamily` from `@shared/ui/tokens`.

**Step 4: Verify**
```bash
npx tsc --noEmit
```

**Step 5: Visual smoke test**
```bash
make run
```
Start recording. Confirm `00:00` appears left of the red ring and counts up each second.

**Step 6: Commit**
```bash
git add src/features/recording/components/RecordingOverlay.tsx
git commit -m "feat(recording): add elapsed MM:SS timer next to recording indicator"
```

---

## Task 6: Wider Stability Meter with Labeled Zones

**Spec:**
- Increase meter width from `5px` to `CameraHUD.meterWidth` (8px).
- Add three zone-tick marks with colored dots on the right side of the track (already exist, needs correct positioning after resize).
- Add a small `STAB` label text above the meter using a React Native `Text` (same approach as timer).
- Dots: low zone dot at 85% from top (green), warn zone dot at 50% (amber), alert zone dot at 15% (red).
- Update `METER_X` to use `CameraHUD.meterX` and `METER_W` to `CameraHUD.meterWidth`.

**Files:**
- Modify: `src/features/recording/components/RecordingOverlay.tsx`

**Step 1: Replace constants at top of file**

```typescript
// Remove:
// const METER_W = 5;
// const METER_H = 150;
// const METER_X = 22;

// Replace references with:
const METER_W = CameraHUD.meterWidth;   // 8
const METER_H = CameraHUD.meterHeight;  // 150
const METER_X = CameraHUD.meterX;       // 20
```

Import `CameraHUD` from `@shared/ui/tokens`.

**Step 2: Add a "STAB" label above the meter (outside Canvas)**

Add to the JSX return (alongside the timer):

```tsx
{/* Stability label — above the meter */}
<View style={styles.stabLabelContainer} pointerEvents="none">
  <Text style={styles.stabLabel}>STAB</Text>
</View>
```

With styles:
```typescript
stabLabelContainer: {
  position: 'absolute',
  left: METER_X - 2,
  top: height / 2 - METER_H / 2 - 20,
},
stabLabel: {
  color: 'rgba(255,255,255,0.35)',
  fontFamily: FontFamily.monoMedium,
  fontSize: 9,
  letterSpacing: 1.5,
},
```

Note: `height` from `useWindowDimensions()` is already available. Move `stabLabelContainer` calculation into a style object using `height` from the hook.

**Step 3: Update zone dot cx values in Skia**

After widening the meter, the dot `cx` offsets need updating:

```typescript
// Zone dots — right side of track
cx={METER_X + METER_W + 6}  // was +5, now +6 (meter is wider)
```

This applies to both the WARN and ALERT circle elements.

**Step 4: Verify**
```bash
npx tsc --noEmit
make run
```
Confirm the meter is visibly wider, labeled "STAB", and dots are properly aligned.

**Step 5: Commit**
```bash
git add src/features/recording/components/RecordingOverlay.tsx
git commit -m "feat(recording): widen stability meter + add STAB label above track"
```

---

## Task 7: Redesign Camera Settings Panel (Frosted Glass + Safe-Area-Aware)

**Spec:**
- Replace flat dark background with glass style: `CameraHUD.glassBg` + `1px rgba(255,255,255,0.10)` border.
- Fix bottom anchor: currently hardcoded `bottom: 130`. Must use `bottomSafePad` from `RecordScreen`.
- Pass `bottomOffset` prop to `CameraSettingsPanel` so it positions itself relative to the CTA.
- Increase row padding for better touch ergonomics.
- Label font stays mono, but dimmed (`textDimmed`) for a cleaner hierarchy.
- Segment buttons: rounded `Radius.sm` pill shape, slightly taller touch target.
- HDR row: replace `Switch` with the same seg-btn pattern for visual consistency.

**Files:**
- Modify: `src/features/recording/components/CameraSettingsPanel.tsx`
- Modify: `src/features/recording/components/RecordScreen.tsx` (pass `bottomOffset` prop)

**Step 1: Add `bottomOffset` prop to CameraSettingsPanel**

```typescript
interface Props {
  visible: boolean;
  bottomOffset: number;   // pixels from physical bottom (CTA area bottom + gap)
}
```

**Step 2: Update panel style to use the prop**

```typescript
// In the component:
const panelBottom = bottomOffset + 24;  // 24 gap above CTA

// In StyleSheet — panel.bottom is now dynamic, use inline style override:
<View style={[styles.panel, { bottom: panelBottom }]}>
```

Remove hardcoded `bottom: 130` from `styles.panel`.

**Step 3: Update panel background and border**

```typescript
panel: {
  position: 'absolute',
  left: Spacing.base,
  right: Spacing.base,
  backgroundColor: CameraHUD.glassBg,
  borderRadius: Radius.lg,
  borderWidth: 1,
  borderColor: 'rgba(255,255,255,0.10)',
  paddingVertical: Spacing.md,
  paddingHorizontal: Spacing.base,
  zIndex: 25,
},
```

**Step 4: Update row + label styles**

```typescript
row: {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  paddingVertical: 10,            // was Spacing.sm (8) — slightly more room
  borderBottomWidth: StyleSheet.hairlineWidth,
  borderBottomColor: 'rgba(255,255,255,0.08)',
},
label: {
  color: CameraHUD.textDimmed,    // was rgba(255,255,255,0.6)
  fontFamily: FontFamily.monoMedium,
  fontSize: 11,
  letterSpacing: 1.5,
  width: 50,
},
```

**Step 5: Replace HDR Switch with seg-btn pair**

Remove the `<Switch>` and replace with:

```tsx
{/* HDR */}
<View style={styles.row}>
  <Text style={styles.label}>HDR</Text>
  <View style={styles.controls}>
    {(['on', 'off'] as const).map((val) => {
      const active = val === 'on' ? isHDREnabled : !isHDREnabled;
      return (
        <TouchableOpacity
          key={val}
          style={[styles.segBtn, active && styles.segBtnActive]}
          onPress={() => setHDR(val === 'on')}
        >
          <Text style={[styles.segBtnText, active && styles.segBtnTextActive]}>
            {val.toUpperCase()}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
</View>
```

Remove the `Switch` import from `react-native`.

**Step 6: Update seg-btn styles for better sizing**

```typescript
segBtn: {
  paddingHorizontal: 10,
  paddingVertical: 6,
  borderRadius: Radius.sm,
  backgroundColor: 'rgba(255,255,255,0.08)',
  minWidth: 36,
  alignItems: 'center',
},
segBtnActive: {
  backgroundColor: Colors.accent,
},
segBtnText: {
  color: CameraHUD.textDimmed,
  fontFamily: FontFamily.monoMedium,
  fontSize: 11,
  letterSpacing: 1,
},
segBtnTextActive: {
  color: Colors.white,
},
```

**Step 7: Pass `bottomOffset` from RecordScreen**

In `RecordScreen.tsx`, compute the offset and pass it:

```tsx
{/* CTA area height = CameraHUD.ctaOuterSize (80) + 24 bottom pad */}
<CameraSettingsPanel
  visible={settingsVisible}
  bottomOffset={bottomSafePad + CameraHUD.ctaOuterSize + 24}
/>
```

**Step 8: Add CameraHUD import to CameraSettingsPanel.tsx**

```typescript
import { CameraHUD } from '@shared/ui/tokens';
```

**Step 9: Verify**
```bash
npx tsc --noEmit
make run
```
Open settings panel. Confirm: glass background, no Switch, panel sits 24px above CTA button.

**Step 10: Commit**
```bash
git add src/features/recording/components/CameraSettingsPanel.tsx src/features/recording/components/RecordScreen.tsx
git commit -m "feat(recording): redesign settings panel (glass style, safe-area-aware, seg-btn HDR)"
```

---

## Task 8: Walk-Around Progress Arc Around CTA

**Spec:**
- During recording, draw a thin progress arc around the outer CTA ring in the Skia canvas.
- Arc sweeps from top (−90°) clockwise, completing at 60 seconds (`CameraHUD.progressTarget`).
- Color: `#0EA5E9` (accent blue), 2px stroke, overlaid outside the outer ring.
- When complete (≥ 60s), arc glows green and stays at 360°.
- Skia `Path` with `addArc` driven by `elapsedSeconds` SharedValue.
- Arc center is at the CTA button's center — computed from `width`, `height`, and `bottomSafePad`.

**Important constraint:** The Skia canvas is `absoluteFill` over the full screen. The CTA is in a rotating controls wrapper. In portrait the CTA center is `{ x: width/2, y: height - bottomSafePad - 24 - ctaOuterSize/2 }`. This positioning must match `RecordScreen`'s CTA layout.

**Files:**
- Modify: `src/features/recording/components/RecordingOverlay.tsx`
- Modify: `src/features/recording/components/RecordingOverlay.tsx` props (add `bottomSafePad` + `isPortrait`)

**Step 1: Add new props to RecordingOverlayProps**

```typescript
interface RecordingOverlayProps {
  detectionBBox: SharedValue<[number, number, number, number, number]>;
  vibrationMagnitude: SharedValue<number>;
  elapsedSeconds: SharedValue<number>;
  focusRing: FocusRingState;
  bottomSafePad: number;    // NEW
  isPortrait: boolean;      // NEW
}
```

**Step 2: Compute arc center inside the component**

```typescript
// CTA center in absolute canvas coordinates (portrait only; landscape uses rotated wrapper)
const ctaCY = isPortrait
  ? height - bottomSafePad - 24 - CameraHUD.ctaOuterSize / 2
  : height / 2;
const ctaCX = width / 2;
const arcR = CameraHUD.ctaOuterSize / 2 + 6; // just outside the outer ring
```

**Step 3: Add arc derived value**

```typescript
import { Path, Skia } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';

const arcPath = useDerivedValue(() => {
  const secs = elapsedSeconds.value;
  const pct = Math.min(secs / CameraHUD.progressTarget, 1);
  const sweepDeg = pct * 360;
  const path = Skia.Path.Make();
  path.addArc(
    { x: ctaCX - arcR, y: ctaCY - arcR, width: arcR * 2, height: arcR * 2 },
    -90,
    sweepDeg,
  );
  return path;
});

const arcColor = useDerivedValue(() => {
  const secs = elapsedSeconds.value;
  return secs >= CameraHUD.progressTarget
    ? CameraHUD.colorSuccess
    : CameraHUD.colorAccent;
});
```

**Step 4: Add arc Path to Skia Canvas (inside `{ringVisible && ...}` conditional)**

```tsx
{ringVisible && (
  <Path
    path={arcPath}
    color={arcColor}
    style="stroke"
    strokeWidth={2.5}
    strokeCap="round"
  />
)}
```

**Step 5: Pass new props from RecordScreen**

```tsx
<RecordingOverlay
  detectionBBox={detectionBBox}
  vibrationMagnitude={vibrationMagnitude}
  elapsedSeconds={elapsedSeconds}
  focusRing={focusRing}
  bottomSafePad={bottomSafePad}
  isPortrait={isPortrait}
/>
```

**Step 6: Verify**
```bash
npx tsc --noEmit
make run
```
Start recording. Confirm a thin blue arc grows clockwise around the CTA button, completing at 60s and turning green.

**Step 7: Commit**
```bash
git add src/features/recording/components/RecordingOverlay.tsx src/features/recording/components/RecordScreen.tsx
git commit -m "feat(recording): add walk-around progress arc around CTA (60s target)"
```

---

## Plan Verification Checklist

Run `/essentials-execute @ai_docs/2026-12-07-record-screen-ui-polish-plan.md` to implement this plan.

After execution, run `/essentials-check @ai_docs/2026-12-07-record-screen-ui-polish-plan.md` to verify.

### Wiring Manifest
| Interface | Implementation | Registration | Plan Task |
|-----------|----------------|--------------|-----------|
| `CameraHUD` token group | `src/shared/ui/tokens.ts` | exported from `src/shared/ui/index.ts` | Task 1 |
| `CloseIcon` / `MenuIcon` helpers | inline in `RecordScreen.tsx` | used in top bar JSX | Task 2 |
| `RecordingGuidanceText` | `RecordingGuidanceText.tsx` (exists) | imported+used in `RecordScreen.tsx` | Task 4 |
| Elapsed timer React Node | `RecordingOverlay.tsx` | wrapped in `{ringVisible && ...}` | Task 5 |
| `stabLabel` text node | `RecordingOverlay.tsx` | always rendered (outside Canvas) | Task 6 |
| `bottomOffset` prop | `CameraSettingsPanel.tsx` | passed from `RecordScreen.tsx` | Task 7 |
| Walk-around arc | `RecordingOverlay.tsx` Skia `<Path>` | inside `{ringVisible && ...}` | Task 8 |

### Regression Hotspots
| # | Behavior | Old Location | New Location | Plan Task | Verified |
|---|----------|-------------|-------------|-----------|----------|
| 1 | `handleCTA` calls startRecording/stopRecording | `RecordScreen.tsx:128` | unchanged | Task 3 | ☐ |
| 2 | Idle→detected status auto-transition | `RecordScreen.tsx:112` | unchanged | Task 4 | ☐ |
| 3 | Landscape rotation wrapper | `RecordScreen.tsx:158` | unchanged | Task 2,3 | ☐ |
| 4 | `bboxOpacity` fade smoothing | `RecordingOverlay.tsx:64` | unchanged | Task 6 | ☐ |
| 5 | Settings panel zIndex above overlay | `CameraSettingsPanel:zIndex:25` | unchanged | Task 7 | ☐ |

### Contract Matrix
| Component | Prop Changes | Breaking? | Plan Task |
|----------|-----------|-----------|-----------|
| `CameraSettingsPanel` | + `bottomOffset: number` | Yes — RecordScreen call site updated in same task | Task 7 |
| `RecordingOverlay` | + `bottomSafePad: number`, `isPortrait: boolean` | Yes — RecordScreen call site updated in same task | Task 8 |

### External Dependencies (Runtime)
| Dependency | Type | Notes |
|------------|------|-------|
| `Skia.Path.Make()` + `addArc` | `@shopify/react-native-skia` v2.14 | Already installed — verify `addArc` API in v2 |
| `runOnJS` | `react-native-reanimated` v4 | Already installed |
| DM Mono font | `@expo-google-fonts/dm-mono` | Already loaded via `useSennaFonts` |

### Credential Source Inventory
*(No credentials required — all changes are local UI.)*

---

**Plan complete and saved to `./ai_docs/2026-12-07-record-screen-ui-polish-plan.md`.**

Ready to verify and execute?

**To execute:** `/essentials-execute @ai_docs/2026-12-07-record-screen-ui-polish-plan.md`
