import { useEffect, useRef } from 'react';
import { Gyroscope } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

const SAMPLE_INTERVAL_MS = 16; // ~60 Hz
const SPEED_WARN_THRESHOLD = 22; // deg/s
const HAPTIC_SEGMENT_DEG = 30;
const RAD_TO_DEG = 180 / Math.PI;

interface WalkaroundResult {
  /** Current max angle reached (0-360), never decrements. SharedValue for Skia/Animated. */
  maxAngleReachedSV: SharedValue<number>;
  /** Smoothed angular speed in deg/s. SharedValue for Skia/Animated. */
  smoothedSpeedSV: SharedValue<number>;
  /** Whether a speed/tilt alert is active. SharedValue for Animated components. */
  captureAlertSV: SharedValue<boolean>;
}

/**
 * Tracks 360-degree walkaround progress via gyroscope integration.
 * All outputs are SharedValues -- no Zustand store writes at 60Hz.
 * React components that need these values should use useAnimatedReaction + runOnJS
 * to update local state at a throttled rate.
 *
 * AXIS SELECTION: Uses gyro.x (device X axis = long edge of phone).
 * In landscape, the world vertical axis maps to device X axis.
 * Math.abs(x) handles both landscape-left and landscape-right orientations.
 */
export function useWalkaroundTracker(
  status: string,
  rollDeg: SharedValue<number>,
): WalkaroundResult {
  const maxAngleReachedSV = useSharedValue(0);
  const smoothedSpeedSV = useSharedValue(0);
  const captureAlertSV = useSharedValue(false);

  const maxAngleRef = useRef(0);
  const smoothedRef = useRef(0);
  const lastTimestampRef = useRef<number | null>(null);
  const lastHapticSegmentRef = useRef(-1);

  useEffect(() => {
    if (status !== 'recording') {
      // Reset on each new recording
      if (status === 'idle' || status === 'countdown') {
        maxAngleRef.current = 0;
        smoothedRef.current = 0;
        lastTimestampRef.current = null;
        lastHapticSegmentRef.current = -1;
        maxAngleReachedSV.value = 0;
        smoothedSpeedSV.value = 0;
        captureAlertSV.value = false;
      }
      return;
    }

    Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);
    const sub = Gyroscope.addListener(({ x }) => {
      const now = Date.now();
      const dt = lastTimestampRef.current != null
        ? (now - lastTimestampRef.current) / 1000
        : SAMPLE_INTERVAL_MS / 1000;
      lastTimestampRef.current = now;

      // Use device X axis -- in landscape, this is the world vertical axis
      // Take abs() so clockwise walking accumulates regardless of landscape-left/right
      const rawDegPerSec = Math.abs(x) * RAD_TO_DEG;

      // Low-pass filter: alpha = 0.2 for new sample
      smoothedRef.current = smoothedRef.current * 0.8 + rawDegPerSec * 0.2;
      smoothedSpeedSV.value = smoothedRef.current;

      // Integrate angle -- accumulate absolute rotation
      const delta = rawDegPerSec * dt;
      if (delta > 0.5) { // dead-zone: ignore micro-jitter below 0.5 deg
        const newMax = Math.min(maxAngleRef.current + delta, 360);
        maxAngleRef.current = newMax;
        maxAngleReachedSV.value = newMax;
      }

      // Haptic on each 30 deg segment completion
      const currentSegment = Math.floor(maxAngleRef.current / HAPTIC_SEGMENT_DEG);
      if (currentSegment > lastHapticSegmentRef.current && currentSegment > 0) {
        lastHapticSegmentRef.current = currentSegment;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      // Alert threshold: speed too fast OR phone tilted
      const isTooFast = smoothedRef.current > SPEED_WARN_THRESHOLD;
      const isTilted = Math.abs(rollDeg.value) > 3.0;
      captureAlertSV.value = isTooFast || isTilted;
    });

    return () => sub.remove();
  }, [
    status,
    maxAngleReachedSV,
    smoothedSpeedSV,
    captureAlertSV,
    rollDeg,
  ]);

  return { maxAngleReachedSV, smoothedSpeedSV, captureAlertSV };
}
