import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius } from '@shared/ui';

export default function VehicleFeaturesScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useVehicleStore((s) => s.savedVehicles.find((v) => v.id === id));
  const features = vehicle?.catalogConfig?.features ?? [];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Vehículo</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Equipamiento</Text>
        <Text style={styles.headerCount}>{features.length} ítems</Text>
      </View>

      <FlatList
        data={features}
        keyExtractor={(item, index) => `${item}-${index}`}
        contentContainerStyle={styles.list}
        renderItem={({ item, index }) => (
          <View style={[styles.row, index % 2 === 0 && styles.rowOdd]}>
            <View style={styles.bullet} />
            <Text style={styles.rowText}>{item}</Text>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>Sin equipamiento registrado.</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },

  header: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,25,35,0.08)',
    backgroundColor: Colors.surface,
  },
  backBtn: { paddingVertical: Spacing.xs },
  backText: { ...TextStyle.body, color: Colors.accent },
  headerTitle: {
    ...TextStyle.heading3,
    color: Colors.textPrimary,
    marginTop: Spacing.xs,
  },
  headerCount: { ...TextStyle.monoSmall, color: Colors.textMuted, marginTop: 2 },

  list: { paddingVertical: Spacing.xs },

  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,25,35,0.05)',
  },
  rowOdd: { backgroundColor: '#F8F9FA' },
  bullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.accent,
    marginTop: 7,
    flexShrink: 0,
  },
  rowText: { ...TextStyle.body, color: Colors.textPrimary, flex: 1, lineHeight: 22 },

  empty: {
    padding: Spacing['2xl'],
    alignItems: 'center',
  },
  emptyText: { ...TextStyle.body, color: Colors.textMuted, fontStyle: 'italic' },
});
