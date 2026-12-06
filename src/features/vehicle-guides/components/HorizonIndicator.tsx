import React from 'react';
import { Line, Group } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

interface HorizonIndicatorProps {
  width: number;
  height: number;
  roll: SharedValue<number>; // degrees
}

const INDICATOR_WIDTH = 80;
const THRESHOLD_DEGREES = 2; // within 2° = "level" (green)

export function HorizonIndicator({ width, height, roll }: HorizonIndicatorProps) {
  const cx = width / 2;
  const cy = height / 2;

  // Skia matrix derived from Reanimated shared value — runs on UI thread
  const transform = useDerivedValue(() => {
    return [{ rotate: (roll.value * Math.PI) / 180 }];
  });

  const color = useDerivedValue(() =>
    Math.abs(roll.value) <= THRESHOLD_DEGREES ? '#00ff88' : '#ff6b35',
  );

  return (
    <Group
      transform={transform}
      origin={{ x: cx, y: cy }}
    >
      <Line
        p1={{ x: cx - INDICATOR_WIDTH, y: cy }}
        p2={{ x: cx + INDICATOR_WIDTH, y: cy }}
        color={color}
        strokeWidth={2}
      />
    </Group>
  );
}
