import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { getVehicle } from '../services/vehicleApiService';
import { mapApiCatalogConfig } from '../types';
import type { CatalogVehicleConfig } from '../types';

function FieldRow({ label, value }: { label: string; value?: string | number | undefined }) {
  if (value == null || value === '') return null;
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{String(value)}</Text>
    </View>
  );
}

function Section({ title, children, loading }: { title: string; children: React.ReactNode; loading?: boolean }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionTitleRow}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {loading && <ActivityIndicator size="small" color={Colors.accent} style={{ marginLeft: Spacing.sm }} />}
      </View>
      {children}
    </View>
  );
}

function ConfigSections({ config }: { config: CatalogVehicleConfig }) {
  return (
    <>
      {(config.powertrain != null) && (
        <Section title="TREN MOTRIZ">
          <FieldRow label="Combustible" value={config.powertrain.engineFuelType} />
          <FieldRow label="Potencia" value={config.powertrain.engineHp != null ? `${config.powertrain.engineHp} HP` : undefined} />
          <FieldRow label="Transmisión" value={config.powertrain.transmissionType} />
          <FieldRow label="Tracción" value={config.powertrain.drivetrain} />
        </Section>
      )}
      {(config.body != null) && (
        <Section title="CARROCERÍA">
          <FieldRow label="Estilo" value={config.body.bodyStyle} />
          <FieldRow label="Puertas" value={config.body.doorCount} />
          <FieldRow label="Asientos" value={config.body.seatCount} />
          <FieldRow label="Alto" value={config.body.heightMm != null ? `${config.body.heightMm} mm` : undefined} />
          <FieldRow label="Ancho" value={config.body.widthMm != null ? `${config.body.widthMm} mm` : undefined} />
        </Section>
      )}
      {(config.chassis != null) && (
        <Section title="CHASIS">
          <FieldRow label="Neumáticos" value={config.chassis.tireSize} />
          <FieldRow label="Llantas" value={config.chassis.rimSize != null ? `${config.chassis.rimSize}"` : undefined} />
          <FieldRow label="Suspensión Delantera" value={config.chassis.suspensionFront} />
          <FieldRow label="Suspensión Trasera" value={config.chassis.suspensionRear} />
          <FieldRow label="Frenos Delanteros" value={config.chassis.brakesFront} />
          <FieldRow label="Frenos Traseros" value={config.chassis.brakesRear} />
        </Section>
      )}
      {(config.performance != null) && (
        <Section title="PERFORMANCE">
          <FieldRow label="Vel. Máxima" value={config.performance.topSpeedKmh != null ? `${config.performance.topSpeedKmh} km/h` : undefined} />
          <FieldRow label="0-100 km/h" value={config.performance.acceleration0100Sec != null ? `${config.performance.acceleration0100Sec} s` : undefined} />
          <FieldRow label="Consumo mixto" value={config.performance.consumptionMixedL100km != null ? `${config.performance.consumptionMixedL100km} L/100km` : undefined} />
        </Section>
      )}
      {(config.manufacturing != null) && (
        <Section title="FABRICACIÓN">
          <FieldRow label="País" value={config.manufacturing.manufacturingCountry} />
          <FieldRow label="Años" value={config.manufacturing.manufacturingYears} />
          <FieldRow label="Plataforma" value={config.manufacturing.platform} />
        </Section>
      )}
      {config.features.length > 0 && (
        <Section title="EQUIPAMIENTO">
          {config.features.map((f) => (
            <View key={f} style={styles.row}>
              <Text style={styles.featureDot}>·</Text>
              <Text style={[styles.rowValue, { flex: 1, textAlign: 'left' }]}>{f}</Text>
            </View>
          ))}
        </Section>
      )}
    </>
  );
}

export function VehicleDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const vehicle = useVehicleStore((s) => s.savedVehicles.find((v) => v.id === id));
  const [detailConfig, setDetailConfig] = useState<CatalogVehicleConfig | null>(
    vehicle?.catalogConfig ?? null
  );
  const [configLoading, setConfigLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    // If we already have config from store (e.g. freshly created), skip fetch
    if (detailConfig != null) return;
    let cancelled = false;
    setConfigLoading(true);
    getVehicle(id)
      .then((apiVehicle) => {
        if (cancelled) return;
        if (apiVehicle.catalog_config != null) {
          setDetailConfig(mapApiCatalogConfig(apiVehicle.catalog_config));
        }
      })
      .catch(() => { /* silently ignore — basic data still shows */ })
      .finally(() => { if (!cancelled) setConfigLoading(false); });
    return () => { cancelled = true; };
  }, [id]);  // eslint-disable-line react-hooks/exhaustive-deps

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

        {/* Identification */}
        <Section title="IDENTIFICACIÓN">
          <FieldRow label="Patente" value={vehicle.licensePlate} />
          <FieldRow label="Cédula" value={vehicle.cedula} />
          <FieldRow label="Chasis" value={vehicle.chassisNumber} />
          <FieldRow label="Motor" value={vehicle.engineNumber} />
        </Section>

        {/* Vehicle basics */}
        <Section title="VEHÍCULO">
          <FieldRow label="Año" value={vehicle.year} />
          <FieldRow label="Marca" value={vehicle.make} />
          <FieldRow label="Modelo" value={vehicle.model} />
          <FieldRow label="Versión" value={vehicle.trim} />
          <FieldRow label="Carrocería" value={vehicle.bodyType} />
          <FieldRow label="Color" value={vehicle.color} />
          <FieldRow label="Uso" value={vehicle.use} />
        </Section>

        {vehicle.odometer != null && (
          <Section title="ESTADO">
            <FieldRow label="Odómetro" value={`${vehicle.odometer.toLocaleString('es-AR')} km`} />
          </Section>
        )}

        {/* Full config sections (from API) */}
        {configLoading && !detailConfig && (
          <Section title="ESPECIFICACIONES" loading>
            <View style={styles.configLoadingPlaceholder} />
          </Section>
        )}
        {detailConfig && <ConfigSections config={detailConfig} />}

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

  hero: { marginBottom: Spacing.xl },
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
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  sectionTitle: { ...TextStyle.label, color: Colors.textMuted },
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
  featureDot: { ...TextStyle.body, color: Colors.accent, marginRight: Spacing.sm, width: 16 },

  configLoadingPlaceholder: { height: 40 },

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
