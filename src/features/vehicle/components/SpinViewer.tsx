import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Colors, FontFamily, Radius, Spacing } from '@shared/ui';
import { useProgressiveFrames } from '../hooks/useProgressiveFrames';
import { clampZoom, frameForDrag, nearestLoaded, NO_ZOOM } from '../utils/spinFrames';

/** Duration of the automatic turn, whatever the number of frames. */
const AUTO_SPIN_TURN_MS = 7000;

interface SpinViewerProps {
  urls: string[];
  /**
   * Fills its parent with the picture turned a quarter turn, for holding the
   * phone sideways (the app itself is locked to portrait).
   */
  rotation?: 90 | -90;
  onClose?: () => void;
  /** Shows the full-screen button in the bottom right corner. */
  onExpand?: () => void;
}

export function SpinViewer({ urls, rotation, onClose, onExpand }: SpinViewerProps) {
  const count = urls.length;
  const { loaded, ready, done } = useProgressiveFrames(urls);
  const [frame, setFrame] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [touched, setTouched] = useState(false);
  const [zoom, setZoom] = useState(NO_ZOOM);
  const zoomRef = useRef(NO_ZOOM);
  const zoomStart = useRef({ zoom: NO_ZOOM, dx: 0, dy: 0 });
  const zoomed = zoom.scale > 1;
  zoomRef.current = zoom;
  const frameRef = useRef(0);
  const startRef = useRef({ frame: 0, x: 0 });
  const spinTimer = useRef<ReturnType<typeof setInterval>>(undefined);
  frameRef.current = frame;

  useEffect(() => {
    if (!ready || touched || count === 0) return;
    let steps = 0;
    const timer = setInterval(() => {
      steps += 1;
      setFrame(steps % count);
      if (steps >= count) clearInterval(timer);
    }, AUTO_SPIN_TURN_MS / count);
    spinTimer.current = timer;
    return () => clearInterval(timer);
  }, [ready, touched, count]);

  // The detector's view is never rotated, so translations stay in screen axes:
  // sideways, the picture's horizontal is the screen's vertical
  const along = (e: { translationX: number; translationY: number }) =>
    rotation == null ? e.translationX : e.translationY * Math.sign(rotation);
  const turnDistance = rotation == null ? size.width : size.height;
  // Both axes of a drag, seen from the picture
  const inPicture = (e: { translationX: number; translationY: number }) =>
    rotation == null
      ? { dx: e.translationX, dy: e.translationY }
      : { dx: along(e), dy: -Math.sign(rotation) * e.translationX };
  const pictureWidth = rotation == null ? size.width : size.height;
  const pictureHeight = rotation == null ? size.height : size.width;

  const stopAutoSpin = () => {
    clearInterval(spinTimer.current);
    setTouched(true);
  };

  const pan = Gesture.Pan()
    .withTestId('spin-pan')
    .runOnJS(true)
    .enabled(ready)
    // A second finger means a pinch, not a turn
    .maxPointers(1)
    // onStart, not onBegin: a tap or a vertical scroll must not count as a touch
    .onStart((e) => {
      stopAutoSpin();
      startRef.current = { frame: frameRef.current, x: along(e) };
      zoomStart.current = { zoom: zoomRef.current, ...inPicture(e) };
    })
    .onUpdate((e) => {
      // Zoomed in, one finger moves around the picture; otherwise it turns the car
      if (zoomRef.current.scale > 1) {
        const { zoom: from, dx, dy } = zoomStart.current;
        const now = inPicture(e);
        setZoom(clampZoom(
          { scale: from.scale, x: from.x + now.dx - dx, y: from.y + now.dy - dy },
          pictureWidth, pictureHeight,
        ));
        return;
      }
      const { frame: from, x } = startRef.current;
      setFrame(frameForDrag(from, along(e) - x, turnDistance, count));
    });
  if (zoomed) pan.minDistance(4);
  else if (rotation == null) pan.activeOffsetX([-8, 8]).failOffsetY([-12, 12]);
  else pan.activeOffsetY([-8, 8]);

  const pinch = Gesture.Pinch()
    .withTestId('spin-pinch')
    .runOnJS(true)
    .enabled(ready)
    .onStart(() => {
      stopAutoSpin();
      zoomStart.current = { zoom: zoomRef.current, dx: 0, dy: 0 };
    })
    .onUpdate((e) => {
      const { zoom: from } = zoomStart.current;
      const next = clampZoom({ ...from, scale: from.scale * e.scale }, pictureWidth, pictureHeight);
      zoomRef.current = next;
      setZoom(next);
    })
    .onEnd(() => {
      // Almost unzoomed counts as unzoomed, so dragging turns the car again
      if (zoomRef.current.scale < 1.05) setZoom(NO_ZOOM);
    });

  const shown = nearestLoaded(frame, loaded, count);
  const step = (delta: number) => {
    setTouched(true);
    setFrame((f) => (f + delta + count) % count);
  };

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
      <View
        style={rotation == null ? styles.stage : styles.fill}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setSize({ width, height });
        }}
        accessible={rotation == null}
        accessibilityRole="adjustable"
        accessibilityLabel="Vista 360 del vehículo"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 4 : -4)}
      >
        <View
          style={
            rotation == null
              ? styles.content
              : [styles.content, {
                  position: 'absolute',
                  width: size.height,
                  height: size.width,
                  left: (size.width - size.height) / 2,
                  top: (size.height - size.width) / 2,
                  transform: [{ rotate: `${rotation}deg` }],
                }]
          }
        >
          {shown != null ? (
            <View
              testID="spin-zoom"
              style={[StyleSheet.absoluteFill, {
                transform: [{ translateX: zoom.x }, { translateY: zoom.y }, { scale: zoom.scale }],
              }]}
            >
              <Image
                source={{ uri: urls[shown]! }}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                cachePolicy="memory-disk"
                // Keep the full resolution, which zooming needs
                allowDownscaling={false}
                transition={0}
              />
            </View>
          ) : done ? (
            <Text style={styles.hint}>No se pudo cargar la vista 360</Text>
          ) : (
            <ActivityIndicator color={Colors.accent} />
          )}
          {shown != null && (!ready || !touched) && (
            <Text style={[styles.hint, styles.badge]}>{ready ? 'Desliza para girar' : 'Cargando…'}</Text>
          )}
          {onExpand != null && (
            <TouchableOpacity
              style={styles.expand}
              onPress={onExpand}
              accessibilityRole="button"
              accessibilityLabel="Pantalla completa"
              hitSlop={8}
            >
              {/* Four corner brackets, as on video players */}
              <View style={styles.expandIcon}>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </View>
            </TouchableOpacity>
          )}
          {onClose != null && (
            <TouchableOpacity
              style={styles.close}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Cerrar vista 360"
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: '#1A2332',
  },
  fill: { flex: 1, alignSelf: 'stretch' },
  content: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  close: {
    position: 'absolute',
    top: Spacing.base,
    right: Spacing['2xl'],
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  closeText: { color: Colors.white, fontSize: 16 },
  expand: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  expandIcon: { width: 16, height: 16 },
  corner: { position: 'absolute', width: 6, height: 6, borderColor: Colors.white },
  topLeft: { top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2 },
  topRight: { top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2 },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2 },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2 },
  hint: { fontFamily: FontFamily.mono, fontSize: 12, color: Colors.white },
  badge: {
    position: 'absolute',
    bottom: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(0,0,0,0.55)',
    overflow: 'hidden',
  },
});
