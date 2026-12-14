import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Platform } from 'react-native';
import { Colors, FontFamily, Spacing, Radius } from '@shared/ui';

interface ShotSuccessOverlayProps {
  visible: boolean;
  photoPath: string | null;
  shotName: string;
  capturedCount: number;
  total: number;
  onRetake: () => void;
  onDone: () => void;
}

function toFileUri(path: string): string {
  if (path.startsWith('file://')) return path;
  return 'file://' + path;
}

export function ShotSuccessOverlay({
  visible, photoPath, shotName, capturedCount, total, onRetake, onDone,
}: ShotSuccessOverlayProps) {
  if (!visible || !photoPath) return null;

  return (
    <View style={styles.overlay}>
      {/* Full-screen photo preview */}
      <Image
        source={{ uri: toFileUri(photoPath) }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* Dark gradient overlay for legibility */}
      <View style={styles.topGradient} pointerEvents="none" />
      <View style={styles.bottomGradient} pointerEvents="none" />

      {/* Top bar */}
      <View style={styles.topBar}>
        <View style={styles.shotBadge}>
          <Text style={styles.shotBadgeText}>{shotName}</Text>
        </View>
        <Text style={styles.counter}>{capturedCount} / {total}</Text>
      </View>

      {/* Bottom action bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.retakeBtn} onPress={onRetake} activeOpacity={0.8}>
          <Text style={styles.retakeBtnText}>↩  Repetir</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.keepBtn} onPress={onDone} activeOpacity={0.8}>
          <Text style={styles.keepBtnText}>Usar foto  ✓</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: '#000',
  },
  topGradient: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: 120,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  bottomGradient: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    height: 160,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  topBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: 56,
    paddingBottom: Spacing.base,
  },
  shotBadge: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.full,
    paddingHorizontal: 12, paddingVertical: 4,
  },
  shotBadgeText: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    color: Colors.white,
    fontWeight: '700',
  },
  counter: {
    fontFamily: FontFamily.mono,
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingBottom: 48,
    paddingTop: Spacing.xl,
  },
  retakeBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.20)',
  },
  retakeBtnText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 15,
    color: Colors.white,
  },
  keepBtn: {
    flex: 2,
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.40,
    shadowRadius: 12,
    elevation: 6,
  },
  keepBtnText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 15,
    color: Colors.white,
  },
});
