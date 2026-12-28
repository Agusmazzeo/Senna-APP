import React from 'react';
import { View } from 'react-native';

// View-based icon (no react-native-svg dependency).
export function TrashIcon({ color = '#fff' }: { color?: string }) {
  const bar = { position: 'absolute', borderRadius: 1, backgroundColor: color } as const;
  return (
    <View style={{ width: 18, height: 22 }}>
      {/* Handle */}
      <View style={[bar, { top: 0, left: 5, width: 8, height: 2 }]} />
      {/* Lid */}
      <View style={[bar, { top: 4, left: 0, right: 0, height: 2 }]} />
      {/* Body */}
      <View style={{ position: 'absolute', top: 8, left: 1, right: 1, bottom: 0, borderWidth: 1.5, borderColor: color, borderRadius: 2 }} />
      {/* Lines */}
      {[5, 8.5, 12].map((left) => (
        <View key={left} style={[bar, { top: 11, bottom: 3, left, width: 1.5 }]} />
      ))}
    </View>
  );
}
