import { useEffect } from 'react';
import { Accelerometer } from 'expo-sensors';
import { useSharedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

const SAMPLE_INTERVAL_MS = 50; // 20 Hz

/**
 * Returns a SharedValue<number> containing the current roll angle in degrees.
 * Formula: atan2(accel.x, sqrt(accel.y^2 + accel.z^2)) * (180/PI)
 * expo-sensors Accelerometer returns values in units of g (not m/s^2).
 * In landscape orientation this represents the horizon tilt.
 */
export function useRollAngle(): SharedValue<number> {
  const rollDeg = useSharedValue(0);

  useEffect(() => {
    Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const roll = Math.atan2(x, Math.sqrt(y * y + z * z)) * (180 / Math.PI);
      rollDeg.value = roll;
    });
    return () => sub.remove();
  }, [rollDeg]);

  return rollDeg;
}
