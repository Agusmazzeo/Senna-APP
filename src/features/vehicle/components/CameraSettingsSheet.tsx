import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, Switch,
  Animated, ScrollView,
} from 'react-native';
import { useCameraStore } from '@store/index';
import { useSettingsStore } from '@store/index';
import { Colors, FontFamily, Spacing, Radius } from '@shared/ui';
import type { FlashMode, LensType } from '@features/camera';

interface CameraSettingsSheetProps {
  visible: boolean;
  onClose: () => void;
}

const FLASH_OPTIONS: { label: string; value: FlashMode }[] = [
  { label: 'Apagado', value: 'off' },
  { label: 'Auto', value: 'auto' },
  { label: 'Encendido', value: 'on' },
];

const LENS_OPTIONS: { label: string; value: LensType }[] = [
  { label: 'Normal', value: 'wide' },
  { label: 'Gran angular', value: 'ultraWide' },
];

const EV_STEP = 0.5;
const EV_MIN = -2;
const EV_MAX = 2;

export function CameraSettingsSheet({ visible, onClose }: CameraSettingsSheetProps) {
  const slideAnim = useRef(new Animated.Value(600)).current;

  const flashMode = useCameraStore((s) => s.flashMode);
  const activeLens = useCameraStore((s) => s.activeLens);
  const exposureCompensation = useCameraStore((s) => s.exposureCompensation);
  const isHDREnabled = useCameraStore((s) => s.isHDREnabled);
  const setFlashMode = useCameraStore((s) => s.setFlashMode);
  const setActiveLens = useCameraStore((s) => s.setActiveLens);
  const setExposureCompensation = useCameraStore((s) => s.setExposureCompensation);
  const setHDR = useCameraStore((s) => s.setHDR);

  const showGrid = useSettingsStore((s) => s.showGrid);
  const hapticFeedback = useSettingsStore((s) => s.hapticFeedback);
  const setShowGrid = useSettingsStore((s) => s.setShowGrid);
  const setHapticFeedback = useSettingsStore((s) => s.setHapticFeedback);

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: visible ? 0 : 600,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  }, [visible, slideAnim]);

  function stepExposure(direction: 1 | -1) {
    const next = Math.round((exposureCompensation + direction * EV_STEP) * 10) / 10;
    if (next >= EV_MIN && next <= EV_MAX) {
      setExposureCompensation(next);
    }
  }

  function formatEV(ev: number) {
    if (ev === 0) return '0 EV';
    return (ev > 0 ? '+' : '') + ev.toFixed(1) + ' EV';
  }

  return (
    <Animated.View
      style={[styles.sheet, { transform: [{ translateY: slideAnim }] }]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      {/* Handle */}
      <View style={styles.handle} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Ajustes de cámara</Text>
        <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* ── Camera section ── */}
        <Text style={styles.sectionLabel}>Cámara</Text>

        {/* Flash */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Flash</Text>
          <View style={styles.pillGroup}>
            {FLASH_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.pill, flashMode === opt.value && styles.pillActive]}
                onPress={() => setFlashMode(opt.value)}
                activeOpacity={0.7}
              >
                <Text style={[styles.pillText, flashMode === opt.value && styles.pillTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Lens */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Lente</Text>
          <View style={styles.pillGroup}>
            {LENS_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.value}
                style={[styles.pill, activeLens === opt.value && styles.pillActive]}
                onPress={() => setActiveLens(opt.value)}
                activeOpacity={0.7}
              >
                <Text style={[styles.pillText, activeLens === opt.value && styles.pillTextActive]}>
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.divider} />

        {/* Exposure */}
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Exposición</Text>
          <View style={styles.evControl}>
            <TouchableOpacity
              style={[styles.evBtn, exposureCompensation <= EV_MIN && styles.evBtnDisabled]}
              onPress={() => stepExposure(-1)}
              disabled={exposureCompensation <= EV_MIN}
              activeOpacity={0.7}
            >
              <Text style={styles.evBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.evValue}>{formatEV(exposureCompensation)}</Text>
            <TouchableOpacity
              style={[styles.evBtn, exposureCompensation >= EV_MAX && styles.evBtnDisabled]}
              onPress={() => stepExposure(1)}
              disabled={exposureCompensation >= EV_MAX}
              activeOpacity={0.7}
            >
              <Text style={styles.evBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.divider} />

        {/* HDR */}
        <View style={styles.row}>
          <View style={styles.rowLabelGroup}>
            <Text style={styles.rowLabel}>HDR</Text>
            <Text style={styles.rowSub}>Mayor rango dinámico</Text>
          </View>
          <Switch
            value={isHDREnabled}
            onValueChange={setHDR}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: Colors.accent }}
            thumbColor={Colors.white}
          />
        </View>

        {/* ── Overlay section ── */}
        <Text style={[styles.sectionLabel, { marginTop: Spacing.xl }]}>Superposición</Text>

        {/* Grid */}
        <View style={styles.row}>
          <View style={styles.rowLabelGroup}>
            <Text style={styles.rowLabel}>Cuadrícula</Text>
            <Text style={styles.rowSub}>Regla de los tercios</Text>
          </View>
          <Switch
            value={showGrid}
            onValueChange={setShowGrid}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: Colors.accent }}
            thumbColor={Colors.white}
          />
        </View>

        <View style={styles.divider} />

        {/* Haptic */}
        <View style={styles.row}>
          <View style={styles.rowLabelGroup}>
            <Text style={styles.rowLabel}>Vibración</Text>
            <Text style={styles.rowSub}>Al capturar foto</Text>
          </View>
          <Switch
            value={hapticFeedback}
            onValueChange={setHapticFeedback}
            trackColor={{ false: 'rgba(255,255,255,0.15)', true: Colors.accent }}
            thumbColor={Colors.white}
          />
        </View>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: '#0F172A',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 48,
    maxHeight: '80%',
  },
  handle: {
    width: 36, height: 4, borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.20)',
    alignSelf: 'center',
    marginTop: Spacing.base,
    marginBottom: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  title: { fontFamily: FontFamily.sansBold, fontSize: 16, color: Colors.white },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.10)',
    justifyContent: 'center', alignItems: 'center',
  },
  closeBtnText: { color: 'rgba(255,255,255,0.65)', fontSize: 14 },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.sm },

  sectionLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.accent,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
    marginTop: Spacing.base,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.base,
    gap: Spacing.base,
  },
  rowLabelGroup: { flex: 1 },
  rowLabel: { fontFamily: FontFamily.sans, fontSize: 15, color: Colors.white },
  rowSub: { fontFamily: FontFamily.mono, fontSize: 10, color: 'rgba(255,255,255,0.40)', marginTop: 2 },

  divider: { height: 1, backgroundColor: 'rgba(255,255,255,0.06)' },

  pillGroup: { flexDirection: 'row', gap: 6 },
  pill: {
    paddingHorizontal: 12, paddingVertical: 6,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  pillActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  pillText: { fontFamily: FontFamily.sans, fontSize: 12, color: 'rgba(255,255,255,0.60)' },
  pillTextActive: { color: Colors.white, fontFamily: FontFamily.sansBold },

  evControl: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  evBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.10)',
    justifyContent: 'center', alignItems: 'center',
  },
  evBtnDisabled: { opacity: 0.3 },
  evBtnText: { color: Colors.white, fontSize: 20, lineHeight: 24 },
  evValue: { fontFamily: FontFamily.mono, fontSize: 13, color: Colors.white, minWidth: 60, textAlign: 'center' },
});
