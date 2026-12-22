import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/index';
import { useVehicleStore } from '@store/index';
import { useVehicleImages } from '@features/vehicle/hooks/useVehicleImages';
import { Colors, TextStyle, Spacing, Radius, FontFamily } from '@shared/ui';

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export default function SessionSummaryScreen() {
  const vehicleID = useCaptureSessionStore((s) => s.vehicleID);
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const shotlistTotal = useCaptureSessionStore((s) => s.shotlistTotal);
  const clearSession = useCaptureSessionStore((s) => s.clearSession);
  const setVehicleID = useCaptureSessionStore((s) => s.setVehicleID);

  const savedVehicles = useVehicleStore((s) => s.savedVehicles);
  const currentVehicle = savedVehicles.find((v) => v.id === vehicleID);
  const nextVehicle = savedVehicles.find((v) => v.id !== vehicleID);

  const sessionCount = Object.keys(capturedPhotos).length;
  const { images: serverImages } = useVehicleImages(vehicleID);
  // After upload, server images reflect the true total; fall back to session count while loading
  const uploadedCount = serverImages.length > 0 ? serverImages.length : sessionCount;
  const isPartial = shotlistTotal != null && uploadedCount < shotlistTotal;

  const now = new Date();
  const refStr = `SNN-${now.getFullYear()}-${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}`;

  const vehicleTitle = currentVehicle
    ? [currentVehicle.year, currentVehicle.make, currentVehicle.model].filter(Boolean).join(' ')
    : 'Vehículo';
  const vin = currentVehicle?.chassisNumber ?? currentVehicle?.licensePlate ?? '—';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>

      {/* ── Scrollable content ────────────────────────────────────────────── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Icon */}
        <View style={isPartial ? styles.warnRingOuter : styles.successRingOuter}>
          <View style={isPartial ? styles.warnRingInner : styles.successRingInner}>
            <Text style={isPartial ? styles.warnCheck : styles.successCheck}>
              {isPartial ? '!' : '✓'}
            </Text>
          </View>
        </View>

        {/* Eyebrow + title */}
        <Text style={isPartial ? styles.eyebrowPartial : styles.eyebrowSuccess}>
          {isPartial ? 'SESIÓN PARCIAL' : 'SESIÓN COMPLETADA'}
        </Text>
        <Text style={styles.vehicleName}>{vehicleTitle}</Text>
        <Text style={styles.vehicleVin}>{vin}</Text>

        {/* Partial banner */}
        {isPartial && (
          <View style={styles.partialBanner}>
            <Text style={styles.partialBannerText}>
              {uploadedCount} de {shotlistTotal} tomas subidas
            </Text>
          </View>
        )}

        {/* Stat — only uploaded count */}
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{uploadedCount}</Text>
          <Text style={styles.statLabel}>FOTOS SUBIDAS</Text>
        </View>

        {/* Upload ref pill */}
        <View style={styles.uploadRow}>
          <View style={[styles.uploadDot, isPartial && { backgroundColor: Colors.warning }]} />
          <Text style={[styles.uploadText, isPartial && { color: Colors.warning }]}>
            {isPartial ? 'Subida parcial' : 'Subida completada'}
          </Text>
          <Text style={styles.uploadRef}>{refStr}</Text>
        </View>

        {/* Next vehicle suggestion */}
        {nextVehicle && (
          <TouchableOpacity
            style={styles.nextCard}
            onPress={() => {
              setVehicleID(nextVehicle.id);
              router.replace({ pathname: '/(app)/vehicle-detail', params: { id: nextVehicle.id } });
            }}
            activeOpacity={0.7}
          >
            <View style={styles.nextInfo}>
              <Text style={styles.nextLabel}>SIGUIENTE VEHÍCULO</Text>
              <Text style={styles.nextTitle}>
                {[nextVehicle.year, nextVehicle.make, nextVehicle.model].filter(Boolean).join(' ') || 'Vehículo'}
              </Text>
              <Text style={styles.nextVin}>
                {nextVehicle.chassisNumber ?? nextVehicle.licensePlate ?? '—'}
              </Text>
            </View>
            <Text style={styles.nextChevron}>›</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* ── Buttons pinned to bottom ──────────────────────────────────────── */}
      <View style={styles.footer}>
        {nextVehicle && (
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => {
              setVehicleID(nextVehicle.id);
              router.replace({ pathname: '/(app)/vehicle-detail', params: { id: nextVehicle.id } });
            }}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryBtnText}>Iniciar siguiente vehículo</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={styles.ghostBtn}
          onPress={() => { clearSession(); router.replace('/(app)/menu'); }}
          activeOpacity={0.7}
        >
          <Text style={styles.ghostBtnText}>Volver a la lista</Text>
        </TouchableOpacity>
      </View>

    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  scroll: { flex: 1 },
  scrollContent: {
    alignItems: 'center',
    paddingTop: 64,
    paddingBottom: Spacing['2xl'],
    paddingHorizontal: Spacing.xl,
    gap: Spacing.base,
  },

  // ── Success icon ──
  successRingOuter: {
    width: 88, height: 88, borderRadius: 44,
    borderWidth: 2,
    borderColor: 'rgba(16,185,129,0.25)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  successRingInner: {
    width: 72, height: 72, borderRadius: 36,
    borderWidth: 2,
    borderColor: Colors.success,
    justifyContent: 'center', alignItems: 'center',
  },
  successCheck: { color: Colors.success, fontSize: 32, fontFamily: FontFamily.sansExtraBold },

  // ── Partial / warning icon ──
  warnRingOuter: {
    width: 88, height: 88, borderRadius: 44,
    borderWidth: 2,
    borderColor: 'rgba(245,158,11,0.25)',
    justifyContent: 'center', alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  warnRingInner: {
    width: 72, height: 72, borderRadius: 36,
    borderWidth: 2,
    borderColor: Colors.warning,
    justifyContent: 'center', alignItems: 'center',
  },
  warnCheck: { color: Colors.warning, fontSize: 32, fontFamily: FontFamily.sansExtraBold },

  // ── Eyebrow ──
  eyebrowSuccess: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.success,
    letterSpacing: 2,
  },
  eyebrowPartial: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.warning,
    letterSpacing: 2,
  },

  // ── Vehicle ──
  vehicleName: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 22,
    color: Colors.white,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  vehicleVin: { ...TextStyle.monoSmall, color: 'rgba(255,255,255,0.35)' },

  // ── Partial banner ──
  partialBanner: {
    marginTop: Spacing.sm,
    backgroundColor: 'rgba(245,158,11,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.30)',
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  partialBannerText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 14,
    color: Colors.warning,
    textAlign: 'center',
  },

  // ── Stat card ──
  statCard: {
    marginTop: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing['5xl'],
    alignItems: 'center',
    gap: Spacing.xs,
    width: '100%',
  },
  statValue: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 48,
    color: Colors.white,
    lineHeight: 56,
  },
  statLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 1.5,
  },

  // ── Upload ref ──
  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  uploadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.success },
  uploadText: { fontFamily: FontFamily.sansBold, fontSize: 13, color: Colors.success },
  uploadRef: { fontFamily: FontFamily.mono, fontSize: 10, color: 'rgba(255,255,255,0.28)' },

  // ── Next vehicle card ──
  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: Spacing.base,
    width: '100%',
    marginTop: Spacing.sm,
  },
  nextInfo: { flex: 1, gap: 3 },
  nextLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 9,
    color: 'rgba(255,255,255,0.30)',
    letterSpacing: 1.5,
    marginBottom: 2,
  },
  nextTitle: {
    fontFamily: FontFamily.sansBold,
    fontSize: 15,
    color: Colors.white,
  },
  nextVin: { ...TextStyle.monoSmall, color: 'rgba(255,255,255,0.35)' },
  nextChevron: { fontSize: 24, color: 'rgba(255,255,255,0.35)' },

  // ── Footer buttons ──
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing['2xl'],
    paddingTop: Spacing.base,
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  primaryBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.30,
    shadowRadius: 10,
  },
  primaryBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
  ghostBtn: {
    paddingVertical: Spacing.base,
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  ghostBtnText: {
    fontFamily: FontFamily.sansBold,
    fontSize: 15,
    color: 'rgba(255,255,255,0.55)',
  },
});
