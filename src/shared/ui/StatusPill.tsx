import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, FontFamily } from './tokens';

type VehicleStatus = 'completed' | 'in_progress' | 'pending';

const MAP: Record<VehicleStatus, { dot: string; text: string; bg: string; label: string }> = {
  completed:   { dot: Colors.success, text: Colors.successText,  bg: Colors.successLight,  label: 'Completado' },
  in_progress: { dot: Colors.warning, text: Colors.warningText,  bg: Colors.warningLight,  label: 'En progreso' },
  pending:     { dot: Colors.textMuted, text: Colors.textSecondary, bg: '#F8FAFC', label: 'Pendiente' },
};

export function StatusPill({ status }: { status: VehicleStatus }) {
  const cfg = MAP[status];
  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <View style={[styles.dot, { backgroundColor: cfg.dot }]} />
      <Text style={[styles.label, { color: cfg.text }]}>{cfg.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999,
    alignSelf: 'flex-start',
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontSize: 11, fontFamily: FontFamily.sansSemiBold },
});
