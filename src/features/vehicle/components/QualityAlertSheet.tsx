import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import { Colors, FontFamily, Spacing, Radius } from '@shared/ui';

interface QualityAlertSheetProps {
  visible: boolean;
  onRetry: () => void;
  onKeep: () => void;
}

export function QualityAlertSheet({ visible, onRetry, onKeep }: QualityAlertSheetProps) {
  const slideAnim = useRef(new Animated.Value(300)).current;

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: visible ? 0 : 300,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [visible, slideAnim]);

  if (!visible) return null;

  return (
    <Animated.View style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}>
      <View style={styles.handle} />
      <Text style={styles.icon}>⚠</Text>
      <Text style={styles.title}>Posible desenfoque</Text>
      <View style={styles.chips}>
        <View style={styles.chip}><Text style={styles.chipText}>Nitidez</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>Exposición</Text></View>
        <View style={styles.chip}><Text style={styles.chipText}>Nivel</Text></View>
      </View>
      <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.8}>
        <Text style={styles.retryBtnText}>Repetir toma</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.keepBtn} onPress={onKeep} activeOpacity={0.8}>
        <Text style={styles.keepBtnText}>Usar de todas formas</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: Spacing.xl,
    paddingBottom: Spacing['3xl'],
    alignItems: 'center',
    gap: Spacing.base,
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.20)', marginBottom: Spacing.sm },
  icon: { fontSize: 28, color: Colors.warning },
  title: { fontFamily: FontFamily.sansBold, fontSize: 18, color: Colors.white },
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 5,
  },
  chipText: { fontFamily: FontFamily.mono, fontSize: 11, color: 'rgba(255,255,255,0.65)' },
  retryBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.lg,
    paddingVertical: Spacing.base, paddingHorizontal: 48, alignItems: 'center',
  },
  retryBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
  keepBtn: { paddingVertical: Spacing.sm },
  keepBtnText: { fontFamily: FontFamily.sans, fontSize: 14, color: 'rgba(255,255,255,0.45)' },
});
