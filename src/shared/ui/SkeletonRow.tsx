import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Colors, Spacing, Radius } from './tokens';

export function SkeletonRow({ opacity }: { opacity: number }) {
  return (
    <View style={[styles.row, { opacity }]}>
      <View style={styles.bar} />
      <View style={styles.body}>
        <View style={[styles.line, { width: '55%' }]} />
        <View style={[styles.line, { width: '75%', height: 9, marginTop: 6, backgroundColor: '#F1F5F9' }]} />
      </View>
      <View style={styles.right}>
        <View style={[styles.line, { width: 36 }]} />
        <View style={[styles.line, { width: 48, height: 9, marginTop: 5, backgroundColor: '#F1F5F9' }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  bar: { width: 4, height: 36, borderRadius: 2, backgroundColor: '#E2E8F0', flexShrink: 0 },
  body: { flex: 1, gap: 0 },
  right: { alignItems: 'flex-end', gap: 0 },
  line: { height: 12, borderRadius: Radius.xs, backgroundColor: '#E2E8F0' },
});
