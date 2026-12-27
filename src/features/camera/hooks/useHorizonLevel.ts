import { useEffect } from 'react';
import { Accelerometer } from 'expo-sensors';
import { useSharedValue } from 'react-native-reanimated';

const RAD_TO_DEG = 180 / Math.PI;
const SAMPLE_INTERVAL_MS = 16; // ~60 Hz

/**
 * Returns Reanimated shared values for device pitch and roll.
 *
 * pitch > 0 → device tilted toward user (top lifting up)
 * roll  > 0 → device tilted right
 *
 * Values are in degrees, range approximately -90 to +90.
 */
export function useHorizonLevel() {
  const pitch = useSharedValue(0);
  const roll = useSharedValue(0);

  useEffect(() => {
    Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);

    const subscription = Accelerometer.addListener(({ x, y, z }) => {
      // Compute pitch: rotation around x-axis
      pitch.value = Math.atan2(y, Math.sqrt(x * x + z * z)) * RAD_TO_DEG;
      // Compute roll: in landscape, gravity is on x (~±1), so y carries the
      // left/right tilt signal. atan2(y, sqrt(x²+z²)) gives 0° when level.
      roll.value = Math.atan2(y, Math.sqrt(x * x + z * z)) * RAD_TO_DEG;
    });

    return () => subscription.remove();
  }, [pitch, roll]);

  return { pitch, roll };
}
