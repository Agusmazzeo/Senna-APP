import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, FontFamily } from './tokens';

interface ProgressRingProps {
  total: number;
  done: number;
  size?: number;
  color?: string;
}

// View-based progress ring (no react-native-svg dependency).
// Renders a filled arc using two half-circles rotated by pct.
export function ProgressRing({ total, done, size = 44, color = Colors.success }: ProgressRingProps) {
  const pct = total === 0 ? 0 : Math.min(done / total, 1);
  const borderWidth = Math.max(3, size * 0.08);

  return (
    <View style={{ width: size, height: size, position: 'relative', justifyContent: 'center', alignItems: 'center' }}>
      {/* Track */}
      <View style={[
        styles.track,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth,
          borderColor: 'rgba(255,255,255,0.10)',
        },
      ]} />
      {/* Fill arc overlay — simple bordered circle that grows opacity with progress */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            borderRadius: size / 2,
            borderWidth,
            borderColor: color,
            opacity: pct,
          },
        ]}
      />
      {/* Count label */}
      <Text style={[styles.labelText, { color, fontSize: size * 0.27 }]}>{done}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { position: 'absolute' },
  labelText: { fontFamily: FontFamily.sansExtraBold, fontWeight: '800' },
});
