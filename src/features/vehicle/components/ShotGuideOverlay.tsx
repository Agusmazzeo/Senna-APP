import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors, Spacing, Radius, FontFamily } from '@shared/ui';

interface ShotGuideOverlayProps {
  shotName: string;
  progressDots: { done: number; total: number };
  description?: string | null;
  onClose: () => void;
  onSettingsPress: () => void;
}

export function ShotGuideOverlay({ shotName, progressDots, description, onClose, onSettingsPress }: ShotGuideOverlayProps) {
  const [showGuide, setShowGuide] = useState(!!description);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {/* Rule-of-thirds grid */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[styles.gridLine, styles.gridH1]} />
        <View style={[styles.gridLine, styles.gridH2]} />
        <View style={[styles.gridLine, styles.gridV1]} />
        <View style={[styles.gridLine, styles.gridV2]} />
      </View>

      {/* Shot name pill */}
      <View style={styles.shotPillContainer} pointerEvents="none">
        <View style={styles.shotPill}>
          <Text style={styles.shotPillText}>{shotName}</Text>
        </View>
      </View>

      {/* HUD top bar */}
      <View style={styles.hudTop} pointerEvents="box-none">
        <TouchableOpacity style={styles.hudBtn} onPress={onClose}>
          <Text style={styles.hudBtnText}>✕</Text>
        </TouchableOpacity>

        {/* Progress dots */}
        <View style={styles.dots} pointerEvents="none">
          {Array.from({ length: progressDots.total }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i < progressDots.done && styles.dotDone,
                i === progressDots.done && styles.dotActive,
              ]}
            />
          ))}
        </View>

        {/* Settings button — opens camera settings sheet */}
        <TouchableOpacity style={styles.hudBtn} onPress={onSettingsPress}>
          <Text style={styles.hudBtnText}>⚙</Text>
        </TouchableOpacity>
      </View>

      {/* Guide description card */}
      {showGuide && !!description && (
        <View style={styles.guideCard} pointerEvents="box-none">
          <View style={styles.guideCardBody}>
            <Text style={styles.guideCardLabel}>Guía de toma</Text>
            <Text style={styles.guideCardText}>{description}</Text>
          </View>
          <TouchableOpacity style={styles.guideCardClose} onPress={() => setShowGuide(false)}>
            <Text style={styles.guideCardCloseText}>✕</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Re-open guide button */}
      {!showGuide && !!description && (
        <TouchableOpacity style={styles.infoBtn} onPress={() => setShowGuide(true)} pointerEvents="auto">
          <Text style={styles.infoBtnText}>ℹ</Text>
          <Text style={styles.infoBtnLabel}>Guía</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const GRID_COLOR = 'rgba(255,255,255,0.09)';
const HUD_BG = 'rgba(0,0,0,0.55)';

const styles = StyleSheet.create({
  gridLine: { position: 'absolute', backgroundColor: GRID_COLOR },
  gridH1: { left: 0, right: 0, height: 1, top: '33.3%' },
  gridH2: { left: 0, right: 0, height: 1, top: '66.6%' },
  gridV1: { top: 0, bottom: 0, width: 1, left: '33.3%' },
  gridV2: { top: 0, bottom: 0, width: 1, left: '66.6%' },

  shotPillContainer: {
    position: 'absolute',
    top: 110, left: Spacing.xl,
  },
  shotPill: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.full,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  shotPillText: { color: Colors.white, fontSize: 10, fontFamily: FontFamily.mono, fontWeight: '700' },

  hudTop: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: 56,
    paddingBottom: Spacing.base,
  },
  hudBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: HUD_BG,
    justifyContent: 'center', alignItems: 'center',
  },
  hudBtnText: { color: Colors.white, fontSize: 16 },

  dots: { flex: 1, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotDone: { backgroundColor: Colors.success },
  dotActive: { width: 14, borderRadius: 3, backgroundColor: Colors.accent },

  guideCard: {
    position: 'absolute',
    bottom: 148, left: Spacing.base, right: Spacing.base,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: 'rgba(15,23,42,0.88)',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(14,165,233,0.25)',
    padding: Spacing.base,
    gap: Spacing.sm,
  },
  guideCardBody: { flex: 1 },
  guideCardLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 9,
    color: Colors.accent,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  guideCardText: {
    fontFamily: FontFamily.sans,
    fontSize: 13,
    color: 'rgba(255,255,255,0.90)',
    lineHeight: 18,
  },
  guideCardClose: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.10)',
    justifyContent: 'center', alignItems: 'center',
  },
  guideCardCloseText: { color: 'rgba(255,255,255,0.65)', fontSize: 11 },

  infoBtn: {
    position: 'absolute',
    bottom: 160, left: Spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: HUD_BG,
    borderRadius: Radius.full,
    paddingHorizontal: 10, paddingVertical: 6,
  },
  infoBtnText: { color: Colors.accent, fontSize: 13, fontWeight: '700' },
  infoBtnLabel: { fontFamily: FontFamily.sans, fontSize: 11, color: 'rgba(255,255,255,0.75)' },
});
