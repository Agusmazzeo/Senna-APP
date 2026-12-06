import React, { useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  FlatList, SafeAreaView, ActivityIndicator,
} from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { useAuthStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import type { SavedVehicle } from '@features/vehicle/types';

function VehicleCard({ vehicle, onPress }: { vehicle: SavedVehicle; onPress: () => void }) {
  const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ');
  const badge = vehicle.entryMethod === 'card_scan' ? 'Cédula' : 'Manual';
  return (
    <TouchableOpacity style={styles.vehicleCard} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.vehicleCardBody}>
        <Text style={styles.vehicleTitle}>{title || 'Vehículo sin nombre'}</Text>
        <Text style={styles.vehiclePlate}>{vehicle.licensePlate}</Text>
        {vehicle.color ? <Text style={styles.vehicleDetail}>{vehicle.color}</Text> : null}
      </View>
      <View style={styles.vehicleRight}>
        <View style={styles.vehicleBadge}>
          <Text style={styles.vehicleBadgeText}>{badge}</Text>
        </View>
        <Text style={styles.vehicleChevron}>›</Text>
      </View>
    </TouchableOpacity>
  );
}

function EmptyVehicles() {
  return (
    <View style={styles.emptyContainer}>
      <Text style={styles.emptyIcon}>◎</Text>
      <Text style={styles.emptyTitle}>Sin vehículos</Text>
      <Text style={styles.emptySubtitle}>
        Todavía no hay vehículos registrados.{'\n'}Presioná "+" para agregar uno.
      </Text>
    </View>
  );
}

export default function MenuScreen() {
  const savedVehicles = useVehicleStore((s) => s.savedVehicles);
  const fetchFromApi = useVehicleStore((s) => s.fetchFromApi);
  const isFetching = useVehicleStore((s) => s.isFetching);
  const devLogin = useAuthStore((s) => s.devLogin);
  const token = useAuthStore((s) => s.token);

  useFocusEffect(
    useCallback(() => {
      fetchFromApi();
    }, [fetchFromApi]),
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Top header row */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.appName}>SENNA</Text>
            <Text style={styles.appTagline}>CAPTURA DE VEHÍCULOS</Text>
          </View>
          <TouchableOpacity
            style={styles.profileBtn}
            onPress={() => router.push('/(app)/profile')}
            activeOpacity={0.7}
          >
            <Text style={styles.profileBtnText}>◉</Text>
          </TouchableOpacity>
        </View>

        {/* Section header */}
        <View style={styles.sectionHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
            <Text style={styles.sectionLabel}>MIS VEHÍCULOS</Text>
            {isFetching && <ActivityIndicator size="small" color={Colors.accent} />}
          </View>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => router.push('/(app)/create-vehicle')}
            activeOpacity={0.7}
          >
            <Text style={styles.addBtnText}>+</Text>
          </TouchableOpacity>
        </View>

        {/* Vehicle list */}
        <FlatList
          data={savedVehicles}
          keyExtractor={(v) => v.id}
          renderItem={({ item }) => (
            <VehicleCard
              vehicle={item}
              onPress={() =>
                router.push({ pathname: '/(app)/vehicle-detail', params: { id: item.id } })
              }
            />
          )}
          ListEmptyComponent={<EmptyVehicles />}
          contentContainerStyle={styles.listContent}
          style={styles.list}
          showsVerticalScrollIndicator={false}
        />

        <Text style={styles.version}>PoC v0.1.0</Text>

        <TouchableOpacity
          style={styles.settingsBtn}
          onPress={() => router.push('/(app)/api-settings' as Href)}
          activeOpacity={0.7}
        >
          <Text style={styles.settingsBtnText}>⚙ API Settings</Text>
          <Text style={styles.settingsBtnSubtext}>Configure server endpoints</Text>
        </TouchableOpacity>

        {__DEV__ && (
          <TouchableOpacity
            style={[styles.devBtn, { backgroundColor: token ? Colors.success : Colors.textMuted }]}
            onPress={() => devLogin('dev@senna.local', 'devpass123').then(() => alert('Dev login OK')).catch(() => alert('Dev login FAILED — is the API running?'))}
          >
            <Text style={styles.devBtnText}>
              {token ? 'Auth OK (dev)' : 'Dev Login'}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flex: 1,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xl,
    paddingBottom: Spacing.base,
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  appName: { ...TextStyle.displayLogo, color: Colors.textPrimary },
  appTagline: { ...TextStyle.tagline, color: Colors.textMuted, marginTop: Spacing.xs },
  profileBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: Spacing.xs,
    ...Shadow.sm,
  },
  profileBtnText: { fontSize: 20, color: Colors.accent },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  sectionLabel: { ...TextStyle.label, color: Colors.textMuted },
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadow.sm,
  },
  addBtnText: {
    color: Colors.white,
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '300',
    marginTop: -1,
  },

  list: { flex: 1 },
  listContent: { paddingBottom: Spacing.base, flexGrow: 1 },

  vehicleCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadow.card,
  },
  vehicleCardBody: { flex: 1 },
  vehicleTitle: { ...TextStyle.cardTitle, color: Colors.textPrimary },
  vehiclePlate: { ...TextStyle.mono, color: Colors.textSecondary, marginTop: Spacing.xs },
  vehicleDetail: { ...TextStyle.bodySmall, color: Colors.textMuted, marginTop: 2 },
  vehicleRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  vehicleBadge: {
    backgroundColor: Colors.accentLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  vehicleBadgeText: { ...TextStyle.bodySmall, color: Colors.accent },
  vehicleChevron: { fontSize: 22, color: Colors.textMuted },

  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: Spacing['4xl'],
    gap: Spacing.sm,
  },
  emptyIcon: { fontSize: 40, color: Colors.border },
  emptyTitle: { ...TextStyle.heading3, color: Colors.textMuted },
  emptySubtitle: { ...TextStyle.body, color: Colors.textMuted, textAlign: 'center', lineHeight: 22 },

  version: { ...TextStyle.caption, color: Colors.border, textAlign: 'center', marginTop: Spacing.sm },

  devBtn: {
    margin: Spacing.xl,
    padding: Spacing.base,
    borderRadius: Radius.md,
    alignItems: 'center' as const,
  },
  devBtnText: { ...TextStyle.bodySmall, color: Colors.white },
  settingsBtn: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  settingsBtnText: { ...TextStyle.bodySmall, color: Colors.textSecondary },
  settingsBtnSubtext: { ...TextStyle.caption, color: Colors.textMuted, marginTop: 2 },
});
