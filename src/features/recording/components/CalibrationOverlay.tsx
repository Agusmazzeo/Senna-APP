import React from 'react';
import { View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { FontFamily } from '@shared/ui/tokens';
import type { RecordingStatus } from '@features/recording';

const BRACKET_SIZE = 24;
const BRACKET_THICKNESS = 3;
const COLOR_AMBER = '#F59E0B';
const COLOR_GREEN = '#22C55E';

interface Props {
  status: RecordingStatus; // 'idle' | 'calibrating' | 'countdown'
  rollDeg: SharedValue<number>;
  detectionBBox: SharedValue<[number, number, number, number, number]>;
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

export function CalibrationOverlay({ status, rollDeg, detectionBBox }: Props) {
  const { width, height } = useWindowDimensions();

  // Bracket color: green when alignment locked (countdown), amber otherwise
  const bracketColor = status === 'countdown' ? COLOR_GREEN : COLOR_AMBER;

  // Guidance pill text from bbox -- polled at 300ms, not on every frame
  const [pillText, setPillText] = React.useState('Alejate 2 pasos y alinea el auto');

  React.useEffect(() => {
    const interval = setInterval(() => {
      const [left, , right, , confidence] = detectionBBox.value;
      if (confidence < 0.3) {
        setPillText('Posiciona el vehiculo en el encuadre');
        return;
      }
      const ratio = right - left;
      if (ratio < 0.60) setPillText('Alejate 2 pasos y alinea el auto');
      else if (ratio > 0.75) setPillText('Acercate un poco');
      else setPillText('Perfecto! Manten la posicion');
    }, 300);
    return () => clearInterval(interval);
  }, [detectionBBox]);

  // Horizon line color and tilt
  const horizonStyle = useAnimatedStyle(() => {
    const roll = rollDeg.value;
    const isLevel = Math.abs(roll) <= 3;
    return {
      backgroundColor: isLevel ? '#22C55E' : '#EF4444',
      transform: [{ rotate: `${roll}deg` }],
    };
  });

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

      {/* Dynamic guidance pill -- above the top brackets */}
      <View style={[styles.pillContainer, { top: boxTop - 44 }]}>
        <View style={styles.pill}>
          <Text style={styles.pillText}>{pillText}</Text>
        </View>
      </View>

      {/* Artificial horizon line */}
      <View style={[styles.horizonWrapper, { top: height / 2 - 1 }]}>
        <Animated.View style={[styles.horizon, horizonStyle]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bracket: { position: 'absolute' },
  pillContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: 'rgba(18,22,28,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 13,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  horizonWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    alignItems: 'center',
  },
  horizon: {
    width: '80%',
    height: 2,
    borderRadius: 1,
  },
});
