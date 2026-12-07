import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View, Text } from 'react-native';
import {
  Canvas,
  Rect,
  Circle,
  RoundedRect,
  Group,
  Path,
  Skia,
} from '@shopify/react-native-skia';
import {
  useDerivedValue,
  useSharedValue,
  useAnimatedReaction,
  withTiming,
  runOnJS,
  type SharedValue,
} from 'react-native-reanimated';
import { useRecordingStore } from '@store/index';
import { CameraHUD, FontFamily } from '@shared/ui/tokens';
import type { FocusRingState } from '../hooks/useTouchFocus';

interface RecordingOverlayProps {
  /** [left, top, right, bottom, confidence] normalized 0–1; all 0 = no detection */
  detectionBBox: SharedValue<[number, number, number, number, number]>;
  /** Current vibration magnitude (m/s²) from latest sensor sample */
  vibrationMagnitude: SharedValue<number>;
  /** Elapsed recording seconds */
  elapsedSeconds: SharedValue<number>;
  /** Touch-to-focus ring state */
  focusRing: FocusRingState;
  /** Pixels from physical bottom edge — drives arc center position */
  bottomSafePad: number;
  /** True when device is in portrait orientation */
  isPortrait: boolean;
  /** Whether a speed/tilt capture alert is active (SharedValue — avoids re-renders at 60Hz) */
  captureAlertSV: SharedValue<boolean>;
  /** Smoothed angular speed in deg/s (SharedValue — avoids re-renders at 60Hz) */
  smoothedSpeedSV: SharedValue<number>;
}

const SHAKING_WARN_THRESHOLD = 1.5; // m/s² above gravity
const SHAKING_ALERT_THRESHOLD = 3.0;
const DETECTION_CONFIDENCE_THRESHOLD = 0.55;

// Vertical stability meter dimensions — sourced from CameraHUD tokens
const METER_W = CameraHUD.meterWidth;   // 8
const METER_H = CameraHUD.meterHeight;  // 150
const METER_X = CameraHUD.meterX;       // 20

// Derives a formatted MM:SS string from the elapsedSeconds SharedValue.
// Returns a React state string — updated via useAnimatedReaction on JS thread.
function useTimerText(elapsedSeconds: SharedValue<number>): string {
  const [text, setText] = useState('00:00');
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

export function RecordingOverlay({
  detectionBBox,
  vibrationMagnitude,
  elapsedSeconds,
  focusRing,
  bottomSafePad,
  isPortrait,
  captureAlertSV,
  smoothedSpeedSV,
}: RecordingOverlayProps) {
  const { width, height } = useWindowDimensions();
  const status = useRecordingStore((s) => s.status);
  const timerText = useTimerText(elapsedSeconds);

  // Bridge captureAlertSV (SharedValue, updated at 60Hz) to React state
  // so JSX conditionals and Text can read it without causing 60 re-renders/sec.
  const [alertActive, setAlertActive] = useState(false);
  useAnimatedReaction(
    () => captureAlertSV.value,
    (val) => { runOnJS(setAlertActive)(val); },
  );

  // --- Bounding box derived values ---
  const bboxLeft = useDerivedValue(() => detectionBBox.value[0] * width);
  const bboxTop = useDerivedValue(() => detectionBBox.value[1] * height);
  const bboxW = useDerivedValue(
    () => (detectionBBox.value[2] - detectionBBox.value[0]) * width,
  );
  const bboxH = useDerivedValue(
    () => (detectionBBox.value[3] - detectionBBox.value[1]) * height,
  );
  const bboxConf = useDerivedValue(() => detectionBBox.value[4]);

  // Smoothed opacity — fades in immediately on detection, fades out over 400 ms
  // to prevent flickering when model confidence dips for a single frame.
  const bboxOpacity = useSharedValue(0);
  useAnimatedReaction(
    () => bboxConf.value,
    (conf) => {
      bboxOpacity.value = withTiming(conf > 0.1 ? 1 : 0, { duration: conf > 0.1 ? 80 : 400 });
    },
  );

  const bboxColor = useDerivedValue(() =>
    bboxConf.value >= DETECTION_CONFIDENCE_THRESHOLD ? '#00ff88' : '#ffb340',
  );

  // --- Vertical stability meter (left side, centered) ---
  const meterCY = height / 2;
  const meterTop = meterCY - METER_H / 2;
  const meterBottom = meterCY + METER_H / 2;
  // Fill grows from bottom; minimum height = bar width so pill shape is always visible
  const shakingFillH = useDerivedValue(() => {
    const pct = Math.min(vibrationMagnitude.value / SHAKING_ALERT_THRESHOLD, 1);
    return Math.max(pct * METER_H, METER_W);
  });
  const shakingFillY = useDerivedValue(() => meterBottom - shakingFillH.value);

  const shakingColor = useDerivedValue(() => {
    const v = vibrationMagnitude.value;
    if (v >= SHAKING_ALERT_THRESHOLD) return '#ff3b30';
    if (v >= SHAKING_WARN_THRESHOLD) return '#ffb340';
    return '#00ff88';
  });

  // --- Recording status ring (top-right) — pulses at 1 Hz when recording ---
  const ringRadius = useDerivedValue(() => {
    // Pulse: sine wave on elapsedSeconds at 1 Hz, ±4 px
    const pulse = Math.sin(elapsedSeconds.value * Math.PI * 2) * 4;
    return status === 'recording' ? 20 + pulse : 20;
  });

  // ringVisible is a plain React boolean derived from zustand status —
  // safe to use as a JSX conditional since status changes trigger a re-render.
  const ringVisible = status === 'recording';

  // --- Focus ring derived values ---
  const focusBoxLeft = useDerivedValue(() => focusRing.focusX.value - 30);
  const focusBoxTop = useDerivedValue(() => focusRing.focusY.value - 30);

  // --- Walk-around progress arc — sweeps clockwise around CTA button ---
  const ctaCY = isPortrait
    ? height - bottomSafePad - 24 - CameraHUD.ctaOuterSize / 2
    : height / 2;
  const ctaCX = width / 2;
  const arcR = CameraHUD.ctaOuterSize / 2 + 6; // just outside the outer ring

  const arcPath = useDerivedValue(() => {
    const secs = elapsedSeconds.value;
    const pct = Math.min(secs / CameraHUD.progressTarget, 1);
    const sweepDeg = pct * 360;
    const builder = Skia.PathBuilder.Make();
    builder.addArc(
      { x: ctaCX - arcR, y: ctaCY - arcR, width: arcR * 2, height: arcR * 2 },
      -90,
      sweepDeg,
    );
    return builder.build();
  });

  const arcColor = useDerivedValue(() => {
    const secs = elapsedSeconds.value;
    return secs >= CameraHUD.progressTarget
      ? CameraHUD.colorSuccess
      : CameraHUD.colorAccent;
  });

  return (
    <>
      <Canvas style={[StyleSheet.absoluteFill, styles.canvas]} pointerEvents="none">
        {/* Vehicle detection bounding box — hidden when confidence ≤ 0.1 via Group opacity */}
        <Group opacity={bboxOpacity}>
          <Rect
            x={bboxLeft}
            y={bboxTop}
            width={bboxW}
            height={bboxH}
            color={bboxColor}
            style="stroke"
            strokeWidth={2}
          />
        </Group>

        {/* Stability meter — vertical track background */}
        <RoundedRect
          x={METER_X}
          y={meterTop}
          width={METER_W}
          height={METER_H}
          r={METER_W / 2}
          color="rgba(255,255,255,0.08)"
        />

        {/* Zone threshold dots on the right of the track */}
        {/* WARN threshold (50% of bar from bottom) */}
        <Circle
          cx={METER_X + METER_W + 6}
          cy={meterTop + METER_H * 0.5}
          r={2}
          color="rgba(255,179,64,0.6)"
        />
        {/* ALERT threshold (top of bar) */}
        <Circle
          cx={METER_X + METER_W + 6}
          cy={meterTop + METER_H * 0.15}
          r={2}
          color="rgba(255,59,48,0.6)"
        />

        {/* Animated fill — grows from bottom */}
        <RoundedRect
          x={METER_X}
          y={shakingFillY}
          width={METER_W}
          height={shakingFillH}
          r={METER_W / 2}
          color={shakingColor}
        />

        {/* Floating indicator dot at top of fill */}
        <Circle
          cx={METER_X + METER_W / 2}
          cy={shakingFillY}
          r={METER_W / 2 + 2}
          color={shakingColor}
        />

        {/* Recording status ring — only rendered when status === 'recording' */}
        {ringVisible && (
          <Circle
            cx={width - 40}
            cy={48}
            r={ringRadius}
            color="rgba(255,59,48,0.9)"
            style="stroke"
            strokeWidth={3}
          />
        )}

        {/* Filled red dot inside ring when recording */}
        {ringVisible && (
          <Circle
            cx={width - 40}
            cy={48}
            r={8}
            color="#ff3b30"
          />
        )}

        {/* Walk-around progress arc around CTA — visible while recording */}
        {ringVisible && (
          <Path
            path={arcPath}
            color={arcColor}
            style="stroke"
            strokeWidth={2.5}
            strokeCap="round"
          />
        )}

        {/* Touch-to-focus ring — fades in on tap, decays over 1.5s */}
        <Group opacity={focusRing.focusRingOpacity}>
          <RoundedRect
            x={focusBoxLeft}
            y={focusBoxTop}
            width={60}
            height={60}
            r={4}
            color="#ffffff"
            style="stroke"
            strokeWidth={1.5}
          />
          <Circle
            cx={focusRing.focusX}
            cy={focusRing.focusY}
            r={3}
            color="#ffffff"
          />
        </Group>
      </Canvas>

      {/* Recording timer — React Native Text outside Canvas for reliable font rendering */}
      {ringVisible && (
        <View style={styles.timerContainer} pointerEvents="none">
          <Text style={styles.timerText}>{timerText}</Text>
        </View>
      )}

      {/* Speed badge — shown bottom-right while recording */}
      {ringVisible && (
        <View style={styles.speedBadge} pointerEvents="none">
          <View style={[styles.speedPill, alertActive && styles.speedPillAlert]}>
            <Text style={styles.speedText}>
              {alertActive ? 'Velocidad: MUY RAPIDO' : 'Velocidad optima: BIEN'}
            </Text>
          </View>
        </View>
      )}

      {/* Warning banner — shown below top bar when alert is active while recording */}
      {ringVisible && alertActive && (
        <View style={styles.warningBanner} pointerEvents="none">
          <Text style={styles.warningText}>Endereza el telefono y reduce el paso</Text>
        </View>
      )}

      {/* Stability label — above the meter */}
      <View
        style={[styles.stabLabelContainer, { top: height / 2 - METER_H / 2 - 20 }]}
        pointerEvents="none"
      >
        <Text style={styles.stabLabel}>STAB</Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  canvas: { zIndex: 20 },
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
  stabLabelContainer: {
    position: 'absolute',
    left: METER_X - 2,
  },
  stabLabel: {
    color: 'rgba(255,255,255,0.35)',
    fontFamily: FontFamily.monoMedium,
    fontSize: 9,
    letterSpacing: 1.5,
  },
  speedBadge: { position: 'absolute', right: 20, bottom: 110 },
  speedPill: {
    backgroundColor: 'rgba(21,128,61,0.85)',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  speedPillAlert: { backgroundColor: 'rgba(180,83,9,0.85)', borderColor: '#F59E0B' },
  speedText: { color: '#FFFFFF', fontFamily: FontFamily.monoMedium, fontSize: 11 },
  warningBanner: {
    position: 'absolute',
    top: 56,
    left: 40,
    right: 40,
    backgroundColor: 'rgba(180,83,9,0.85)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
    zIndex: 25,
  },
  warningText: { color: '#FFF', fontFamily: FontFamily.sansSemiBold, fontSize: 13 },
});
