import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/index';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow, FontFamily } from '@shared/ui';

function pad(n: number) {
  return String(n).padStart(2, '0');
}

export default function SessionSummaryScreen() {
  const vehicleID = useCaptureSessionStore((s) => s.vehicleID);
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const approvalStatus = useCaptureSessionStore((s) => s.approvalStatus);
  const clearSession = useCaptureSessionStore((s) => s.clearSession);
  const setVehicleID = useCaptureSessionStore((s) => s.setVehicleID);

  const savedVehicles = useVehicleStore((s) => s.savedVehicles);
  const currentVehicle = savedVehicles.find((v) => v.id === vehicleID);
  const nextVehicle = savedVehicles.find((v) => v.id !== vehicleID);

  const totalShots = Object.keys(capturedPhotos).length;
  const approvedShots = Object.keys(approvalStatus).filter(
    (slug) => approvalStatus[slug] === 'approved',
  ).length;
  const qualityPct = totalShots === 0 ? 100 : Math.round((approvedShots / totalShots) * 100);

  const now = new Date();
  const refStr = `SNN-${now.getFullYear()}-${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}`;

  const vehicleTitle = currentVehicle
    ? [currentVehicle.year, currentVehicle.make, currentVehicle.model].filter(Boolean).join(' ')
    : 'Vehículo';
  const vin = currentVehicle?.chassisNumber ?? currentVehicle?.licensePlate ?? '—';

  return (
    <SafeAreaView style={styles.safe} edges={['left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Dark top */}
        <View style={styles.darkTop}>
          {/* Success ring */}
          <View style={styles.successRingOuter}>
            <View style={styles.successRingInner}>
              <Text style={styles.successCheck}>✓</Text>
            </View>
          </View>

          <Text style={styles.eyebrow}>SESIÓN COMPLETADA</Text>
          <Text style={styles.vehicleName}>{vehicleTitle}</Text>
          <Text style={styles.vehicleVin}>{vin}</Text>

          {/* Stats strip */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{totalShots}</Text>
              <Text style={styles.statLabel}>Tomas{'\n'}totales</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>—</Text>
              <Text style={styles.statLabel}>Duración{'\n'}sesión</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{qualityPct}%</Text>
              <Text style={styles.statLabel}>Calidad{'\n'}aprobadas</Text>
            </View>
          </View>

          {/* Upload confirmation */}
          <View style={styles.uploadRow}>
            <View style={styles.uploadDot} />
            <Text style={styles.uploadText}>Subida completada</Text>
            <Text style={styles.uploadRef}>{refStr}</Text>
          </View>
        </View>

        {/* Light bottom */}
        <View style={styles.lightBottom}>

          {/* Next vehicle suggestion */}
          {nextVehicle && (
            <View style={styles.nextSection}>
              <Text style={styles.nextLabel}>SIGUIENTE VEHÍCULO</Text>
              <TouchableOpacity
                style={styles.nextCard}
                onPress={() => {
                  setVehicleID(nextVehicle.id);
                  router.replace({
                    pathname: '/(app)/vehicle-detail',
                    params: { id: nextVehicle.id },
                  });
                }}
                activeOpacity={0.7}
              >
                <View style={styles.nextInfo}>
                  <Text style={styles.nextTitle}>
                    {[nextVehicle.year, nextVehicle.make, nextVehicle.model].filter(Boolean).join(' ') || 'Vehículo'}
                  </Text>
                  <Text style={styles.nextVin}>
                    {nextVehicle.chassisNumber ?? nextVehicle.licensePlate ?? '—'}
                  </Text>
                </View>
                <Text style={styles.nextChevron}>›</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* CTAs */}
          <View style={styles.ctas}>
            {nextVehicle && (
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={() => {
                  setVehicleID(nextVehicle.id);
                  router.replace({
                    pathname: '/(app)/vehicle-detail',
                    params: { id: nextVehicle.id },
                  });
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

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  scroll: { flexGrow: 1 },

  darkTop: {
    backgroundColor: '#0F172A',
    alignItems: 'center',
    paddingTop: 60,
    paddingBottom: Spacing['2xl'],
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },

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
  successCheck: { color: Colors.success, fontSize: 32, fontWeight: '700' },

  eyebrow: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.success,
    letterSpacing: 2,
    marginBottom: Spacing.xs,
  },
  vehicleName: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 22,
    color: Colors.white,
    textAlign: 'center',
  },
  vehicleVin: { ...TextStyle.monoSmall, color: 'rgba(255,255,255,0.35)' },

  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.base,
    width: '100%',
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    alignItems: 'center',
  },
  statValue: { fontFamily: FontFamily.sansExtraBold, fontSize: 20, color: Colors.white },
  statLabel: { ...TextStyle.caption, color: Colors.textMuted, marginTop: 2, textAlign: 'center' },

  uploadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: 'rgba(16,185,129,0.08)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.sm,
  },
  uploadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.success },
  uploadText: { fontFamily: FontFamily.sansBold, fontSize: 13, color: Colors.success },
  uploadRef: { fontFamily: FontFamily.mono, fontSize: 10, color: 'rgba(255,255,255,0.35)' },

  lightBottom: {
    backgroundColor: Colors.canvas,
    padding: Spacing.xl,
    gap: Spacing.xl,
    flex: 1,
    paddingBottom: Spacing['5xl'],
  },

  nextSection: { gap: Spacing.sm },
  nextLabel: { ...TextStyle.label, color: Colors.textMuted },
  nextCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    ...Shadow.sm,
  },
  nextInfo: { flex: 1 },
  nextTitle: { ...TextStyle.cardTitle, color: Colors.textPrimary },
  nextVin: { ...TextStyle.monoSmall, color: Colors.textMuted, marginTop: 2 },
  nextChevron: { fontSize: 22, color: Colors.textMuted },

  ctas: { gap: Spacing.sm },
  primaryBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  primaryBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
  ghostBtn: {
    paddingVertical: Spacing.base,
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  ghostBtnText: { ...TextStyle.cta, color: Colors.textSecondary },
});
