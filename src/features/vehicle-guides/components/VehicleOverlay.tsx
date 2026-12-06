import React from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  Canvas,
  Path,
  Circle,
  Line,
  Group,
  DashPathEffect,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { useDerivedValue, interpolateColor } from 'react-native-reanimated';
import { useSettingsStore } from '@store/index';
import type { VehicleGuide } from '../types';
import type { SharedValue } from 'react-native-reanimated';
import type { DeviceOrientation } from '@features/recording/hooks/useDeviceOrientation';
import { GridLines } from './GridLines';

const DETECTION_THRESHOLD = 0.55;
const COLOR_IDLE   = '#000000';
const COLOR_LOCKED = '#000000';

interface VehicleOverlayProps {
  guide: VehicleGuide;
  pitch: SharedValue<number>;
  detectionConfidence?: SharedValue<number>;
  deviceOrientation?: DeviceOrientation;
}

export function VehicleOverlay({
  guide,
  pitch,
  detectionConfidence,
  deviceOrientation = 'portrait',
}: VehicleOverlayProps) {
  const { width, height } = useWindowDimensions();
  const showGrid = useSettingsStore((s) => s.showGrid);
  const showSilhouette = useSettingsStore((s) => s.showSilhouette);

  const shapeColor = useDerivedValue(() => {
    const conf = detectionConfidence?.value ?? 0;
    const t = conf >= DETECTION_THRESHOLD ? 1 : conf / DETECTION_THRESHOLD;
    return interpolateColor(t, [0, 1], [COLOR_IDLE, COLOR_LOCKED]);
  });

  const shapeTransform = useMemo(() => {
    const shape = guide.overlayShape;
    if (shape == null) return undefined;

    if (deviceOrientation === 'landscape-left') {
      // Rotate -90° inside portrait canvas so guide appears horizontal in landscape-left view.
      // Derived: s = H/vW, tx = W/2 - vH*s/2, ty = H  (fills portrait H = landscape width)
      const s = height / shape.viewBox.width;
      const tx = width / 2 - (shape.viewBox.height * s) / 2;
      return [{ translateX: tx }, { translateY: height }, { rotate: -Math.PI / 2 }, { scale: s }];
    }

    if (deviceOrientation === 'landscape-right') {
      // Rotate +90°: tx = W/2 + vH*s/2, ty = 0
      const s = height / shape.viewBox.width;
      const tx = width / 2 + (shape.viewBox.height * s) / 2;
      return [{ translateX: tx }, { translateY: 0 }, { rotate: Math.PI / 2 }, { scale: s }];
    }

    // Portrait (default)
    const scale = width / shape.viewBox.width;
    const ty = (height - shape.viewBox.height * scale) / 2;
    return [{ translateY: ty }, { scale }];
  }, [guide.overlayShape, width, height, deviceOrientation]);

  const { overlayShape } = guide;

  return (
    <Canvas style={[StyleSheet.absoluteFill, styles.canvas]} pointerEvents="none">
      {showGrid && <GridLines width={width} height={height} />}

      {showSilhouette && (
        <>
          {overlayShape != null ? (
            <Group transform={shapeTransform ?? []}>
              {overlayShape.paths.map((p, i) => (
                <Path
                  key={`p-${i}`}
                  path={p.d}
                  color={shapeColor}
                  style="stroke"
                  strokeWidth={p.strokeWidth}
                  strokeCap="round"
                  strokeJoin="round"
                  opacity={p.opacity ?? 1}
                />
              ))}
              {overlayShape.circles.map((c, i) =>
                c.dashed ? (
                  <Circle
                    key={`c-${i}`}
                    cx={c.cx}
                    cy={c.cy}
                    r={c.r}
                    color={shapeColor}
                    style="stroke"
                    strokeWidth={c.strokeWidth}
                    opacity={c.opacity ?? 1}
                  >
                    <DashPathEffect intervals={[6, 6]} />
                  </Circle>
                ) : (
                  <Circle
                    key={`c-${i}`}
                    cx={c.cx}
                    cy={c.cy}
                    r={c.r}
                    color={shapeColor}
                    style="stroke"
                    strokeWidth={c.strokeWidth}
                    opacity={c.opacity ?? 1}
                  />
                ),
              )}
              {overlayShape.lines.map((l, i) =>
                l.dashed != null ? (
                  <Line
                    key={`l-${i}`}
                    p1={{ x: l.x1, y: l.y1 }}
                    p2={{ x: l.x2, y: l.y2 }}
                    color={shapeColor}
                    strokeWidth={l.strokeWidth}
                    opacity={l.opacity ?? 1}
                  >
                    <DashPathEffect intervals={l.dashed} />
                  </Line>
                ) : (
                  <Line
                    key={`l-${i}`}
                    p1={{ x: l.x1, y: l.y1 }}
                    p2={{ x: l.x2, y: l.y2 }}
                    color={shapeColor}
                    strokeWidth={l.strokeWidth}
                    opacity={l.opacity ?? 1}
                  />
                ),
              )}
            </Group>
          ) : (
            <Path
              path={guide.silhouettePath}
              color="rgba(255,255,255,0.15)"
              style="stroke"
              strokeWidth={1.5}
            />
          )}
        </>
      )}

    </Canvas>
  );
}

const styles = StyleSheet.create({
  canvas: { zIndex: 10 },
});
