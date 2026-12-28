import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { Colors, FontFamily, Radius, Spacing } from '@shared/ui';
import { useProgressiveFrames } from '../hooks/useProgressiveFrames';
import { frameForDrag, nearestLoaded } from '../utils/spinFrames';

const AUTO_SPIN_MS = 60;

export function SpinViewer({ urls }: { urls: string[] }) {
  const count = urls.length;
  const { loaded, ready, done } = useProgressiveFrames(urls);
  const [frame, setFrame] = useState(0);
  const [width, setWidth] = useState(0);
  const [touched, setTouched] = useState(false);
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
    }, AUTO_SPIN_MS);
    spinTimer.current = timer;
    return () => clearInterval(timer);
  }, [ready, touched, count]);

  const pan = Gesture.Pan()
    .withTestId('spin-pan')
    .runOnJS(true)
    .enabled(ready)
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    // onStart, not onBegin: a tap or a vertical scroll must not count as a touch
    .onStart((e) => {
      clearInterval(spinTimer.current);
      setTouched(true);
      startRef.current = { frame: frameRef.current, x: e.translationX };
    })
    .onUpdate((e) => {
      const { frame: from, x } = startRef.current;
      setFrame(frameForDrag(from, e.translationX - x, width, count));
    });

  const shown = nearestLoaded(frame, loaded, count);
  const step = (delta: number) => {
    setTouched(true);
    setFrame((f) => (f + delta + count) % count);
  };

  return (
    <GestureDetector gesture={pan}>
      <View
        style={styles.stage}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Vista 360 del vehículo"
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 4 : -4)}
      >
        {shown != null ? (
          <Image
            source={{ uri: urls[shown]! }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={0}
          />
        ) : done ? (
          <Text style={styles.hint}>No se pudo cargar la vista 360</Text>
        ) : (
          <ActivityIndicator color={Colors.accent} />
        )}
        {shown != null && (!ready || !touched) && (
          <Text style={[styles.hint, styles.badge]}>{ready ? 'Desliza para girar' : 'Cargando…'}</Text>
        )}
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
    alignItems: 'center',
    justifyContent: 'center',
  },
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
