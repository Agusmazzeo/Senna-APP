import { useEffect, useRef } from 'react';
import { Gyroscope } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

const SAMPLE_INTERVAL_MS = 16; // ~60 Hz
const SPEED_WARN_THRESHOLD = 25; // deg/s
const TILT_WARN_DEG = 12;        // degrees from calibrated roll reference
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
 *
 * CALIBRATION: During `countdown` state, gyro X samples are collected to estimate
 * sensor bias (drift at rest in the user's natural grip). The bias is subtracted
 * from every reading during recording so a stationary phone reads ~0 deg/s.
 * The roll angle at recording start is also captured as the tilt reference —
 * the alert fires when tilt deviates MORE than TILT_WARN_DEG from that reference,
 * not from absolute 0°.
 *
 * AXIS: Uses gyro.x (device long edge). In landscape this maps to the world
 * vertical axis. Math.abs(corrected_x) accumulates rotation in either direction.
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

  // Calibration values captured during countdown
  const gyroBiasRef = useRef(0);
  const rollRefRef = useRef(0);
  const calibSamplesRef = useRef<number[]>([]);

  useEffect(() => {
    // ── Countdown: collect gyro samples for bias calibration ──────────────────
    if (status === 'countdown') {
      calibSamplesRef.current = [];
      Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);
      const sub = Gyroscope.addListener(({ x }) => {
        calibSamplesRef.current.push(x);
      });
      return () => sub.remove();
    }

    // ── Idle: reset everything for next recording ─────────────────────────────
    if (status === 'idle' || status === 'calibrating') {
      maxAngleRef.current = 0;
      smoothedRef.current = 0;
      lastTimestampRef.current = null;
      lastHapticSegmentRef.current = -1;
      gyroBiasRef.current = 0;
      rollRefRef.current = 0;
      calibSamplesRef.current = [];
      maxAngleReachedSV.value = 0;
      smoothedSpeedSV.value = 0;
      captureAlertSV.value = false;
      return;
    }

    if (status !== 'recording') return;

    // ── Recording start: finalise calibration ─────────────────────────────────
    const samples = calibSamplesRef.current;
    if (samples.length > 0) {
      gyroBiasRef.current = samples.reduce((s, v) => s + v, 0) / samples.length;
    }
    rollRefRef.current = rollDeg.value; // natural holding angle

    // ── Recording: integrate bias-corrected gyro ──────────────────────────────
    Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);
    const sub = Gyroscope.addListener(({ x }) => {
      const now = Date.now();
      const dt = lastTimestampRef.current != null
        ? (now - lastTimestampRef.current) / 1000
        : SAMPLE_INTERVAL_MS / 1000;
      lastTimestampRef.current = now;

      // Subtract calibrated bias before abs() so noise floor is centered on 0
      const corrected = Math.abs(x - gyroBiasRef.current) * RAD_TO_DEG;

      // Low-pass filter
      smoothedRef.current = smoothedRef.current * 0.8 + corrected * 0.2;
      smoothedSpeedSV.value = smoothedRef.current;

      // Integrate — dead-zone: only accumulate if speed exceeds 1 deg/s
      const delta = corrected * dt;
      if (corrected > 1.0) {
        const newMax = Math.min(maxAngleRef.current + delta, 360);
        maxAngleRef.current = newMax;
        maxAngleReachedSV.value = newMax;
      }

      // Haptic on each 30 deg segment
      const currentSegment = Math.floor(maxAngleRef.current / HAPTIC_SEGMENT_DEG);
      if (currentSegment > lastHapticSegmentRef.current && currentSegment > 0) {
        lastHapticSegmentRef.current = currentSegment;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      // Alert: too fast OR tilted more than TILT_WARN_DEG from calibrated reference
      const isTooFast = smoothedRef.current > SPEED_WARN_THRESHOLD;
      const isTilted = Math.abs(rollDeg.value - rollRefRef.current) > TILT_WARN_DEG;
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
