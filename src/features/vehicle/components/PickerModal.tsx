import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, Modal, FlatList,
  StyleSheet, SafeAreaView,
} from 'react-native';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface Props<T extends string | number> {
  label: string;
  value: T | undefined;
  options: T[];
  onSelect: (value: T) => void;
  disabled?: boolean;
  placeholder?: string;
  formatOption?: (opt: T) => string;
  renderPrefix?: (option: T) => React.ReactNode;
}

export function PickerModal<T extends string | number>({
  label,
  value,
  options,
  onSelect,
  disabled,
  placeholder = 'Seleccionar',
  formatOption = (o) => String(o),
  renderPrefix,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const isLocked = disabled || options.length === 0;

  return (
    <>
      <View style={styles.field}>
        <Text style={styles.label}>{label.toUpperCase()}</Text>
        <TouchableOpacity
          style={[styles.selector, isLocked && styles.selectorDisabled]}
          onPress={() => setOpen(true)}
          disabled={isLocked}
          activeOpacity={0.7}
        >
          {value != null && renderPrefix ? renderPrefix(value) : null}
          <Text style={[styles.selectorText, value == null && styles.placeholder]}>
            {value != null ? formatOption(value) : placeholder}
          </Text>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView style={styles.overlay}>
          <TouchableOpacity style={styles.backdrop} onPress={() => setOpen(false)} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom }]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{label}</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Text style={styles.sheetClose}>✕</Text>
              </TouchableOpacity>
            </View>
            <FlatList
              data={options}
              keyExtractor={(item) => String(item)}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.option, item === value && styles.optionSelected]}
                  onPress={() => { onSelect(item); setOpen(false); }}
                  activeOpacity={0.7}
                >
                  {renderPrefix ? renderPrefix(item) : null}
                  <Text style={[styles.optionText, item === value && styles.optionTextSelected]}>
                    {formatOption(item)}
                  </Text>
                  {item === value && <Text style={styles.optionCheck}>✓</Text>}
                </TouchableOpacity>
              )}
              contentContainerStyle={{ paddingBottom: Spacing.base }}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: Spacing.base },
  label: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.xs },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  selectorDisabled: { opacity: 0.4 },
  selectorText: { ...TextStyle.body, color: Colors.textPrimary, flex: 1 },
  placeholder: { color: Colors.textMuted },
  chevron: { color: Colors.textMuted, fontSize: 20, marginLeft: Spacing.sm },

  overlay: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: Colors.overlayDark },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius['2xl'],
    borderTopRightRadius: Radius['2xl'],
    maxHeight: '70%',
    paddingTop: Spacing.lg,
    ...Shadow.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: Spacing.sm,
  },
  sheetTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  sheetClose: {
    ...TextStyle.bodyLarge,
    color: Colors.textMuted,
    padding: Spacing.sm,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  optionSelected: { backgroundColor: Colors.accentLight },
  optionText: { ...TextStyle.body, color: Colors.textPrimary, flex: 1 },
  optionTextSelected: { color: Colors.accent },
  optionCheck: { color: Colors.accent, fontSize: 16 },
});
