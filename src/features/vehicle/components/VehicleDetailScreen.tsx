import React from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

function FieldRow({ label, value }: { label: string; value?: string | undefined }) {
  if (!value) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useVehicleStore((s) => s.savedVehicles.find((v) => v.id === id));

  if (!vehicle) {
    return (
      <SafeAreaView style={styles.safe}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Volver</Text>
        </TouchableOpacity>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>Vehículo no encontrado.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Vehículo';
  const registeredAt = new Date(vehicle.createdAt).toLocaleDateString('es-AR', {
    day: '2-digit', month: 'long', year: 'numeric',
  });

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Volver</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle} numberOfLines={1}>{title}</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>{title}</Text>
          <Text style={styles.heroPlate}>{vehicle.licensePlate}</Text>
          <View style={styles.heroBadgeRow}>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {vehicle.entryMethod === 'card_scan' ? 'Cédula escaneada' : 'Carga manual'}
              </Text>
            </View>
            <Text style={styles.registeredAt}>Registrado el {registeredAt}</Text>
          </View>
        </View>

        {/* Data sections */}
        <Section title="IDENTIFICACIÓN">
          <FieldRow label="Patente" value={vehicle.licensePlate} />
          <FieldRow label="Cédula" value={vehicle.cedula} />
          <FieldRow label="Chasis" value={vehicle.chassisNumber} />
          <FieldRow label="Motor" value={vehicle.engineNumber} />
        </Section>

        <Section title="VEHÍCULO">
          <FieldRow label="Año" value={vehicle.year != null ? String(vehicle.year) : undefined} />
          <FieldRow label="Marca" value={vehicle.make} />
          <FieldRow label="Modelo" value={vehicle.model} />
          <FieldRow label="Versión" value={vehicle.trim} />
          <FieldRow label="Carrocería" value={vehicle.bodyType} />
          <FieldRow label="Color" value={vehicle.color} />
          <FieldRow label="Uso" value={vehicle.use} />
        </Section>

        {vehicle.odometer != null && (
          <Section title="ESTADO">
            <FieldRow
              label="Odómetro"
              value={`${vehicle.odometer.toLocaleString('es-AR')} km`}
            />
          </Section>
        )}

        {/* Capture actions */}
        <View style={styles.actions}>
          <Text style={styles.actionsLabel}>CAPTURAR VEHÍCULO</Text>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnPrimary]}
            onPress={() => router.push('/(app)/record')}
            activeOpacity={0.8}
          >
            <Text style={styles.actionBtnIcon}>⬤</Text>
            <View style={styles.actionBtnText}>
              <Text style={styles.actionBtnTitle}>Video 360°</Text>
              <Text style={styles.actionBtnSubtitle}>Grabá un recorrido completo en video</Text>
            </View>
            <Text style={styles.actionChevron}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionBtn, styles.actionBtnPrimary]}
            onPress={() => router.push('/(app)/photo-shotlist')}
            activeOpacity={0.8}
          >
            <Text style={styles.actionBtnIcon}>◈</Text>
            <View style={styles.actionBtnText}>
              <Text style={styles.actionBtnTitle}>Lista de Fotos</Text>
              <Text style={styles.actionBtnSubtitle}>Tomá fotos de cada ángulo del vehículo</Text>
            </View>
            <Text style={styles.actionChevron}>›</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  backBtn: { padding: Spacing.xl, paddingBottom: 0 },
  notFound: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  notFoundText: { ...TextStyle.body, color: Colors.textMuted },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    ...Shadow.sm,
  },
  backText: { ...TextStyle.body, color: Colors.accent, width: 60 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary, flex: 1, textAlign: 'center' },

  scroll: { padding: Spacing.xl, paddingBottom: Spacing['5xl'] },

  hero: {
    marginBottom: Spacing.xl,
  },
  heroTitle: { ...TextStyle.heading1, color: Colors.textPrimary },
  heroPlate: { ...TextStyle.monoLarge, color: Colors.textSecondary, marginTop: Spacing.xs },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    flexWrap: 'wrap',
  },
  badge: {
    backgroundColor: Colors.accentLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  badgeText: { ...TextStyle.bodySmall, color: Colors.accent },
  registeredAt: { ...TextStyle.caption, color: Colors.textMuted },

  section: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    ...Shadow.sm,
  },
  sectionTitle: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.sm },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowLabel: { ...TextStyle.body, color: Colors.textSecondary, flex: 1 },
  rowValue: { ...TextStyle.body, color: Colors.textPrimary, flex: 2, textAlign: 'right' },

  actions: { marginTop: Spacing.sm },
  actionsLabel: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.sm },
  actionBtn: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    marginBottom: Spacing.sm,
    ...Shadow.card,
  },
  actionBtnPrimary: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accentLight,
  },
  actionBtnIcon: { fontSize: 22, color: Colors.accent, width: 28, textAlign: 'center' },
  actionBtnText: { flex: 1 },
  actionBtnTitle: { ...TextStyle.cardTitle, color: Colors.accentDark },
  actionBtnSubtitle: { ...TextStyle.bodySmall, color: Colors.textSecondary, marginTop: 2 },
  actionChevron: { fontSize: 20, color: Colors.textMuted },
});
