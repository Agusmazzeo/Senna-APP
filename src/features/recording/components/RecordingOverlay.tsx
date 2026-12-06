import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  Canvas,
  Rect,
  Circle,
  RoundedRect,
  Group,
} from '@shopify/react-native-skia';
import {
  useDerivedValue,
  useSharedValue,
  useAnimatedReaction,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useRecordingStore } from '@store/index';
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
}

const SHAKING_WARN_THRESHOLD = 1.5; // m/s² above gravity
const SHAKING_ALERT_THRESHOLD = 3.0;
const DETECTION_CONFIDENCE_THRESHOLD = 0.55;

// Vertical stability meter dimensions
const METER_W = 5;
const METER_H = 150;
const METER_X = 22;


export function RecordingOverlay({
  detectionBBox,
  vibrationMagnitude,
  elapsedSeconds,
  focusRing,
}: RecordingOverlayProps) {
  const { width, height } = useWindowDimensions();
  const status = useRecordingStore((s) => s.status);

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

  return (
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
        cx={METER_X + METER_W + 5}
        cy={meterTop + METER_H * 0.5}
        r={2}
        color="rgba(255,179,64,0.6)"
      />
      {/* ALERT threshold (top of bar) */}
      <Circle
        cx={METER_X + METER_W + 5}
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
  );
}

const styles = StyleSheet.create({
  canvas: { zIndex: 20 },
});
