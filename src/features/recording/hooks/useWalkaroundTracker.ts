import { useEffect, useRef } from 'react';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import * as Haptics from 'expo-haptics';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { WalkaroundTurn, estimateGyroBias, type Vec3 } from '../utils/walkaroundTurn';

const SAMPLE_INTERVAL_MS = 16; // ~60 Hz
const SPEED_WARN_THRESHOLD = 25; // deg/s
const TILT_WARN_DEG = 12;        // degrees from calibrated roll reference
const HAPTIC_SEGMENT_DEG = 30;

interface WalkaroundResult {
  /** Furthest turn reached in degrees, never decrements. Passes 360 during the overlap. */
  maxAngleReachedSV: SharedValue<number>;
  /** Smoothed angular speed in deg/s. SharedValue for Skia/Animated. */
  smoothedSpeedSV: SharedValue<number>;
  /** Whether a speed/tilt alert is active. SharedValue for Animated components. */
  captureAlertSV: SharedValue<boolean>;
}

/**
 * Tracks 360-degree walkaround progress from the gyroscope and accelerometer.
 * The angle math lives in ../utils/walkaroundTurn.
 *
 * CALIBRATION: gyro samples from `countdown` give the sensor bias, but only if
 * the phone was still. The roll angle at recording start is the tilt reference:
 * the alert fires when tilt deviates MORE than TILT_WARN_DEG from it, not from
 * absolute 0°.
 */
export function useWalkaroundTracker(
  status: string,
  rollDeg: SharedValue<number>,
): WalkaroundResult {
  const maxAngleReachedSV = useSharedValue(0);
  const smoothedSpeedSV = useSharedValue(0);
  const captureAlertSV = useSharedValue(false);

  const smoothedRef = useRef(0);
  const lastHapticSegmentRef = useRef(-1);

  // Calibration values captured during countdown
  const rollRefRef = useRef(0);
  const calibSamplesRef = useRef<Vec3[]>([]);

  useEffect(() => {
    // ── Countdown: collect gyro samples for bias calibration ──────────────────
    if (status === 'countdown') {
      calibSamplesRef.current = [];
      Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);
      const sub = Gyroscope.addListener(({ x, y, z }) => {
        calibSamplesRef.current.push({ x, y, z });
      });
      return () => sub.remove();
    }

    // ── Idle: reset everything for next recording ─────────────────────────────
    if (status === 'idle' || status === 'calibrating') {
      smoothedRef.current = 0;
      lastHapticSegmentRef.current = -1;
      rollRefRef.current = 0;
      calibSamplesRef.current = [];
      maxAngleReachedSV.value = 0;
      smoothedSpeedSV.value = 0;
      captureAlertSV.value = false;
      return;
    }

    if (status !== 'recording') return;

    // ── Recording start: finalise calibration ─────────────────────────────────
    const turn = new WalkaroundTurn(estimateGyroBias(calibSamplesRef.current));
    rollRefRef.current = rollDeg.value; // natural holding angle

    // ── Recording: follow the turn ────────────────────────────────────────────
    const accSub = Accelerometer.addListener(({ x, y, z, timestamp }) => {
      turn.addAcceleration({ x, y, z }, timestamp);
    });

    Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);
    const gyroSub = Gyroscope.addListener(({ x, y, z, timestamp }) => {
      turn.addRotation({ x, y, z }, timestamp);
      maxAngleReachedSV.value = turn.maxTurnDeg;

      // Low-pass filter
      smoothedRef.current = smoothedRef.current * 0.8 + Math.abs(turn.rateDegS) * 0.2;
      smoothedSpeedSV.value = smoothedRef.current;

      // Haptic on each 30 deg segment
      const currentSegment = Math.floor(turn.maxTurnDeg / HAPTIC_SEGMENT_DEG);
      if (currentSegment > lastHapticSegmentRef.current && currentSegment > 0) {
        lastHapticSegmentRef.current = currentSegment;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }

      // Alert: too fast OR tilted more than TILT_WARN_DEG from calibrated reference
      const isTooFast = smoothedRef.current > SPEED_WARN_THRESHOLD;
      const isTilted = Math.abs(rollDeg.value - rollRefRef.current) > TILT_WARN_DEG;
      captureAlertSV.value = isTooFast || isTilted;
    });

    return () => {
      accSub.remove();
      gyroSub.remove();
    };
  }, [
    status,
    maxAngleReachedSV,
    smoothedSpeedSV,
    captureAlertSV,
    rollDeg,
  ]);

  return { maxAngleReachedSV, smoothedSpeedSV, captureAlertSV };
}
