import React from 'react';
import { StyleSheet } from 'react-native';
import {
  Canvas,
  Circle,
  RoundedRect,
  Group,
} from '@shopify/react-native-skia';
import {
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import type { FocusRingState } from '../hooks/useTouchFocus';

interface RecordingOverlayProps {
  /** Touch-to-focus ring state */
  focusRing: FocusRingState;
}

export function RecordingOverlay({ focusRing }: RecordingOverlayProps) {
  // --- Focus ring derived values ---
  const focusBoxLeft = useDerivedValue(() => focusRing.focusX.value - 30);
  const focusBoxTop = useDerivedValue(() => focusRing.focusY.value - 30);

  return (
    <Canvas style={[StyleSheet.absoluteFill, styles.canvas]} pointerEvents="none">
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
