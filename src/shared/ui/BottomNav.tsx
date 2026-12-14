import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors, TextStyle, Spacing } from './tokens';

type NavTab = 'vehicles' | 'settings';

interface BottomNavProps {
  active: NavTab;
}

const TABS: { key: NavTab; label: string; href: string }[] = [
  { key: 'vehicles', label: 'Vehículos', href: '/(app)/menu' },
  { key: 'settings', label: 'Ajustes',   href: '/(app)/profile' },
];

export function BottomNav({ active }: BottomNavProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingBottom: insets.bottom + Spacing.sm }]}>
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <TouchableOpacity
            key={tab.key}
            style={styles.item}
            onPress={() => router.replace(tab.href as never)}
            activeOpacity={0.7}
          >
            <View style={[styles.bar, isActive && styles.barActive]} />
            <Text style={[styles.label, isActive && styles.labelActive]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
  },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  bar: { width: 24, height: 2, borderRadius: 999, backgroundColor: 'transparent' },
  barActive: { backgroundColor: Colors.accent },
  label: { ...TextStyle.caption, color: Colors.textMuted, fontWeight: '600' },
  labelActive: { color: Colors.accent },
});
