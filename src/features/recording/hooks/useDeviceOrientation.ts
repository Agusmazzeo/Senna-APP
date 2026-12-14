import { useEffect, useState } from 'react';
import { Accelerometer } from 'expo-sensors';

/** portrait = upright, landscape-left = tilted left, landscape-right = tilted right */
export type DeviceOrientation = 'portrait' | 'landscape-left' | 'landscape-right';

/**
 * Detects device orientation using the accelerometer (300 ms interval).
 * Defaults to portrait until the first sample arrives.
 */
export function useDeviceOrientation(): DeviceOrientation {
  const [orientation, setOrientation] = useState<DeviceOrientation>('portrait');

  useEffect(() => {
    Accelerometer.setUpdateInterval(300);
    // Hysteresis: require a stronger tilt to enter landscape, weaker to leave it.
    // This prevents oscillation near the portrait/landscape boundary.
    const ENTER_LANDSCAPE = 0.55; // |x| must exceed this to switch to landscape
    const EXIT_LANDSCAPE = 0.35;  // |x| must drop below this to return to portrait

    const sub = Accelerometer.addListener(({ x, y }) => {
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      setOrientation((prev) => {
        if (prev === 'portrait') {
          if (ax > ENTER_LANDSCAPE && ax > ay) {
            return x > 0 ? 'landscape-right' : 'landscape-left';
          }
          return 'portrait';
        } else {
          // In landscape — only exit if phone is clearly upright again
          if (ax < EXIT_LANDSCAPE) return 'portrait';
          return x > 0 ? 'landscape-right' : 'landscape-left';
        }
      });
    });
    return () => sub.remove();
  }, []);

  return orientation;
}
