import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Canvas, Path, Skia } from '@shopify/react-native-skia';
import { useSharedValue, useDerivedValue } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { FontFamily } from '@shared/ui/tokens';

const RING_SIZE = 110;
const CX = RING_SIZE / 2;
const CY = RING_SIZE / 2;
const ARC_R = 48;
const COUNTDOWN_SECS = 3;

// Pre-build the full circle track path
const trackBuilder = Skia.PathBuilder.Make();
trackBuilder.addArc(
  { x: CX - ARC_R, y: CY - ARC_R, width: ARC_R * 2, height: ARC_R * 2 },
  -90,
  359.9, // almost-full circle (avoids zero-length path edge case)
);
const TRACK_PATH = trackBuilder.build();

interface Props {
  onComplete: () => void; // called when countdown reaches 0 -- trigger startRecording
}

export function CountdownRingOverlay({ onComplete }: Props) {
  const [displayNum, setDisplayNum] = useState(COUNTDOWN_SECS);
  const progress = useSharedValue(1); // 1 = full arc, 0 = empty
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let seconds = COUNTDOWN_SECS;
    setDisplayNum(seconds);
    progress.value = 1;

    const interval = setInterval(() => {
      seconds -= 1;
      progress.value = seconds / COUNTDOWN_SECS;

      if (seconds > 0) {
        setDisplayNum(seconds);
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        setDisplayNum(0);
        clearInterval(interval);
        // Trigger haptic pulse + recording start
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).then(() => {
          onCompleteRef.current();
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [progress]);

  const arcPath = useDerivedValue(() => {
    const sweepDeg = progress.value * 360;
    if (sweepDeg <= 0) return Skia.Path.Make(); // empty path
    const builder = Skia.PathBuilder.Make();
    builder.addArc(
      { x: CX - ARC_R, y: CY - ARC_R, width: ARC_R * 2, height: ARC_R * 2 },
      -90,
      sweepDeg,
    );
    return builder.build();
  });

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <View style={styles.badge}>
        <Canvas style={{ width: RING_SIZE, height: RING_SIZE, position: 'absolute' }}>
          {/* Track ring (full circle background) */}
          <Path
            path={TRACK_PATH}
            color="rgba(255,255,255,0.1)"
            style="stroke"
            strokeWidth={6}
          />
          {/* Green progress arc */}
          <Path
            path={arcPath}
            color="#22C55E"
            style="stroke"
            strokeWidth={6}
            strokeCap="round"
          />
        </Canvas>

        {/* Number */}
        <Text style={styles.number}>{displayNum > 0 ? displayNum : ''}</Text>
        <Text style={styles.sub}>Perfecto! Iniciando...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 25,
  },
  badge: {
    width: RING_SIZE,
    height: RING_SIZE,
    borderRadius: RING_SIZE / 2,
    backgroundColor: 'rgba(18,22,28,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 2,
  },
  number: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansBold,
    fontSize: 36,
    textAlign: 'center',
  },
  sub: {
    color: 'rgba(255,255,255,0.65)',
    fontFamily: FontFamily.sans,
    fontSize: 11,
    textAlign: 'center',
  },
});
