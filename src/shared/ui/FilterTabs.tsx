import React from 'react';
import { ScrollView, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Colors, TextStyle, Spacing, Radius, Shadow } from './tokens';

interface FilterTabsProps {
  tabs: string[];
  active: string;
  onChange: (tab: string) => void;
}

export function FilterTabs({ tabs, active, onChange }: FilterTabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.container}
    >
      {tabs.map((tab) => {
        const isActive = tab === active;
        return (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, isActive ? styles.tabActive : styles.tabInactive]}
            onPress={() => onChange(tab)}
            activeOpacity={0.7}
          >
            <Text style={[styles.label, isActive ? styles.labelActive : styles.labelInactive]}>
              {tab}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0, flexShrink: 0 },
  container: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.sm, gap: Spacing.sm, alignItems: 'center' },
  tab: { paddingHorizontal: Spacing.base, paddingVertical: 7, borderRadius: Radius.full },
  tabActive: { backgroundColor: Colors.textPrimary },
  tabInactive: {
    backgroundColor: Colors.surface, borderWidth: 1.5, borderColor: Colors.border, ...Shadow.sm,
  },
  label: { fontSize: 12, fontWeight: '600' },
  labelActive: { color: Colors.white },
  labelInactive: { color: Colors.textSecondary },
});
