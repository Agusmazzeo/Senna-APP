import { useCallback } from 'react';
import { useSharedValue, withTiming, withSequence } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import type { Camera } from 'react-native-vision-camera';

export interface FocusRingState {
  focusX: SharedValue<number>;
  focusY: SharedValue<number>;
  focusRingOpacity: SharedValue<number>;
}

export function useTouchFocus(cameraRef: React.RefObject<Camera | null>): {
  focusRing: FocusRingState;
  handleFocusTap: (x: number, y: number) => void;
} {
  const focusX = useSharedValue(0);
  const focusY = useSharedValue(0);
  const focusRingOpacity = useSharedValue(0);

  const handleFocusTap = useCallback(
    (x: number, y: number) => {
      focusX.value = x;
      focusY.value = y;
      // Flash in, hold, fade out over ~1.3s
      focusRingOpacity.value = withSequence(
        withTiming(1, { duration: 100 }),
        withTiming(1, { duration: 800 }),
        withTiming(0, { duration: 400 }),
      );

      // Drive Camera2 focus point — catch devices that don't support tap-to-focus
      cameraRef.current?.focus({ x, y }).catch(() => {});
    },
    [cameraRef, focusX, focusY, focusRingOpacity],
  );

  return {
    focusRing: { focusX, focusY, focusRingOpacity },
    handleFocusTap,
  };
}
