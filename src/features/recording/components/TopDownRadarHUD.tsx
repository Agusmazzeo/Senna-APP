import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Canvas, Path, Circle, RoundedRect, Skia } from '@shopify/react-native-skia';
import type { SkPath } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import type { RecordingStatus } from '@features/recording';

const SIZE = 116;
const CX = SIZE / 2;
const CY = SIZE / 2;
const ARC_R = 50;       // arc ring radius
const ORBIT_R = 46;     // orbiting dot radius
const SEGMENT_GAP_DEG = 2;
const SEGMENT_SWEEP_DEG = 30 - SEGMENT_GAP_DEG; // 28 deg

const COLOR_COMPLETED  = '#22C55E';
const COLOR_CURRENT    = '#F59E0B';
const COLOR_START_BLUE = '#3B82F6';
const COLOR_INACTIVE   = 'rgba(255,255,255,0.22)';

function degToRad(d: number) {
  'worklet';
  return (d * Math.PI) / 180;
}

// Pre-build static arc paths outside the component.
// Paths never change shape -- only their color changes at runtime.
const SEGMENT_PATHS = Array.from({ length: 12 }, (_, i) => {
  const startDeg = -90 + i * 30;
  const builder = Skia.PathBuilder.Make();
  builder.addArc(
    { x: CX - ARC_R, y: CY - ARC_R, width: ARC_R * 2, height: ARC_R * 2 },
    startDeg,
    SEGMENT_SWEEP_DEG,
  );
  return builder.build();
});

interface SegmentArcProps {
  index: number;
  path: SkPath;
  status: RecordingStatus;
  maxAngleReachedSV: SharedValue<number>;
}

function SegmentArc({ index, path, status, maxAngleReachedSV }: SegmentArcProps) {
  const color = useDerivedValue(() => {
    const completedSegs = Math.min(Math.floor(maxAngleReachedSV.value / 30), 12);
    if (index < completedSegs) return COLOR_COMPLETED;
    if (index === completedSegs && status === 'recording') return COLOR_CURRENT;
    if (index === 0 && status !== 'recording') return COLOR_START_BLUE;
    return COLOR_INACTIVE;
  });

  return (
    <Path
      path={path}
      color={color}
      style="stroke"
      strokeWidth={5}
      strokeCap="butt"
    />
  );
}

interface Props {
  status: RecordingStatus;
  maxAngleReachedSV: SharedValue<number>;
}

export function TopDownRadarHUD({ status, maxAngleReachedSV }: Props) {
  // Orbiting camera dot position -- follows maxAngle around ORBIT_R
  const orbitX = useDerivedValue(() => {
    const angle = degToRad(-90 + maxAngleReachedSV.value);
    return CX + Math.cos(angle) * ORBIT_R;
  });
  const orbitY = useDerivedValue(() => {
    const angle = degToRad(-90 + maxAngleReachedSV.value);
    return CY + Math.sin(angle) * ORBIT_R;
  });

  return (
    <View style={styles.container}>
      <Canvas style={{ width: SIZE, height: SIZE }}>
        {/* Background circle */}
        <Circle cx={CX} cy={CY} r={SIZE / 2 - 2} color="rgba(18,22,28,0.80)" />

        {/* 12 arc segments -- each is a SegmentArc sub-component */}
        {SEGMENT_PATHS.map((path, i) => (
          <SegmentArc
            key={i}
            index={i}
            path={path}
            status={status}
            maxAngleReachedSV={maxAngleReachedSV}
          />
        ))}

        {/* Simplified top-down car body.
            Use RoundedRect (NOT Rect -- Skia Rect has no r prop). */}
        <RoundedRect
          x={CX - 8}
          y={CY - 14}
          width={16}
          height={28}
          r={3}
          color="rgba(255,255,255,0.35)"
        />

        {/* Orbiting camera dot */}
        <Circle cx={orbitX} cy={orbitY} r={4} color="#FFFFFF" />
        <Circle
          cx={orbitX}
          cy={orbitY}
          r={6}
          color="rgba(255,255,255,0.3)"
          style="stroke"
          strokeWidth={1}
        />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
});
