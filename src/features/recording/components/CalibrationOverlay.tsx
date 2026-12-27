import React, { useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useAnimatedReaction,
  useSharedValue,
  withSpring,
  runOnJS,
} from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';

const BRACKET_SIZE = 24;
const BRACKET_THICKNESS = 3;
const COLOR_POOR  = '#EF4444';
const COLOR_AMBER = '#F59E0B';
const COLOR_GREEN = '#22C55E';

interface Props {
  rollDeg: SharedValue<number>;
  qualityScore: SharedValue<number>;
}

function CornerBracket({
  corner,
  color,
}: {
  corner: 'tl' | 'tr' | 'bl' | 'br';
  color: string;
}) {
  const isTop = corner === 'tl' || corner === 'tr';
  const isLeft = corner === 'tl' || corner === 'bl';
  return (
    <View style={{ width: BRACKET_SIZE, height: BRACKET_SIZE }}>
      {/* Horizontal arm */}
      <View
        style={{
          position: 'absolute',
          [isTop ? 'top' : 'bottom']: 0,
          [isLeft ? 'left' : 'right']: 0,
          width: BRACKET_SIZE,
          height: BRACKET_THICKNESS,
          backgroundColor: color,
          borderRadius: 1,
        }}
      />
      {/* Vertical arm */}
      <View
        style={{
          position: 'absolute',
          [isTop ? 'top' : 'bottom']: 0,
          [isLeft ? 'left' : 'right']: 0,
          width: BRACKET_THICKNESS,
          height: BRACKET_SIZE,
          backgroundColor: color,
          borderRadius: 1,
        }}
      />
    </View>
  );
}

export function CalibrationOverlay({ rollDeg, qualityScore }: Props) {
  const { width, height } = useWindowDimensions();

  // Bridge qualityScore SharedValue → React state for bracket color (300ms is fine)
  const [quality, setQuality] = useState(0);
  useAnimatedReaction(
    () => qualityScore.value,
    (q) => { runOnJS(setQuality)(q); },
  );

  // Smooth roll with 0.5° dead zone — snaps to 0 when nearly level
  const smoothedRoll = useSharedValue(0);
  useAnimatedReaction(
    () => rollDeg.value,
    (raw) => {
      const target = Math.abs(raw) < 0.5 ? 0 : raw;
      smoothedRoll.value = withSpring(target, { damping: 20, stiffness: 120 });
    },
  );

  // Track whether device is level (|roll| < 2°) to color the horizon line green
  const [isLevel, setIsLevel] = useState(false);
  useAnimatedReaction(
    () => Math.abs(rollDeg.value) < 2.0,
    (level) => { runOnJS(setIsLevel)(level); },
  );

  const bracketColor = (isLevel || quality >= 0.70) ? COLOR_GREEN : quality >= 0.35 ? COLOR_AMBER : COLOR_POOR;
  const horizonLineColor = isLevel ? COLOR_GREEN : '#93C5FD';

  // Horizon line tilt — smoothed and color-reactive
  const horizonStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${smoothedRoll.value}deg` }],
  }));

  // Box dimensions for the bracket guide (65% width, 55% height, centered)
  const boxW = width * 0.65;
  const boxH = height * 0.55;
  const boxLeft = (width - boxW) / 2;
  const boxTop = (height - boxH) / 2;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* L-shaped corner brackets */}
      <View style={[styles.bracket, { left: boxLeft - BRACKET_SIZE / 2, top: boxTop - BRACKET_SIZE / 2 }]}>
        <CornerBracket corner="tl" color={bracketColor} />
      </View>
      <View style={[styles.bracket, { right: width - (boxLeft + boxW) - BRACKET_SIZE / 2, top: boxTop - BRACKET_SIZE / 2 }]}>
        <CornerBracket corner="tr" color={bracketColor} />
      </View>
      <View style={[styles.bracket, { left: boxLeft - BRACKET_SIZE / 2, bottom: height - (boxTop + boxH) - BRACKET_SIZE / 2 }]}>
        <CornerBracket corner="bl" color={bracketColor} />
      </View>
      <View style={[styles.bracket, { right: width - (boxLeft + boxW) - BRACKET_SIZE / 2, bottom: height - (boxTop + boxH) - BRACKET_SIZE / 2 }]}>
        <CornerBracket corner="br" color={bracketColor} />
      </View>

      {/* Artificial horizon line */}
      <View style={[styles.horizonWrapper, { top: height / 2 - 1 }]}>
        <Animated.View style={[styles.horizon, { borderBottomColor: horizonLineColor }, horizonStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bracket: { position: 'absolute' },
  horizonWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    alignItems: 'center',
  },
  horizon: {
    width: '80%',
    height: 0,
    borderBottomWidth: 2,
    borderBottomColor: '#93C5FD',
    borderStyle: 'dashed',
  },
});
