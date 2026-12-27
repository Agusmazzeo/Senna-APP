import React, { useCallback, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  FlatList, TextInput, ActivityIndicator, RefreshControl, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  interpolate,
} from 'react-native-reanimated';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { useVehicleStore } from '@store/index';
import { useAuthStore } from '@store/index';
import { deleteVehicle } from '@features/vehicle/services/vehicleApiService';
import {
  Colors, TextStyle, Spacing, Radius, Shadow, FontFamily,
  BottomNav, FilterTabs, SkeletonRow, StatusPill, StatusBanner,
} from '@shared/ui';
import type { SavedVehicle } from '@features/vehicle/types';
import { useVehicleImages } from '@features/vehicle/hooks/useVehicleImages';

function getVehicleStatus(_vehicle: SavedVehicle): 'completed' | 'in_progress' | 'pending' {
  return 'pending';
}

const TABS = ['Todos', 'En progreso', 'Completados', 'Pendientes'];
const TAB_STATUS: Record<string, string> = {
  'En progreso': 'in_progress',
  'Completados': 'completed',
  'Pendientes': 'pending',
};

const STATUS_BAR_COLOR: Record<string, string> = {
  completed: Colors.success,
  in_progress: Colors.warning,
  pending: Colors.textMuted,
};

function VehicleRow({ vehicle, onPress }: { vehicle: SavedVehicle; onPress: () => void }) {
  const { images } = useVehicleImages(vehicle.id);
  const status = getVehicleStatus(vehicle);
  const title = [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Vehículo';
  const vin = vehicle.chassisNumber ?? vehicle.licensePlate ?? '';
  const barColor = STATUS_BAR_COLOR[status];
  const dateStr = new Date(vehicle.createdAt).toLocaleDateString('es-AR', {
    day: '2-digit', month: '2-digit', year: '2-digit',
  });

  return (
    <TouchableOpacity style={rowStyles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={[rowStyles.bar, { backgroundColor: barColor }]} />
      <View style={rowStyles.info}>
        <Text style={rowStyles.name} numberOfLines={1}>{title}</Text>
        <Text style={rowStyles.vin}>{vin}</Text>
        <StatusPill status={status} />
      </View>
      <View style={rowStyles.right}>
        <Text style={rowStyles.shots}>
          {images.length > 0 ? `${images.length} fotos` : 'Sin fotos'}
        </Text>
        <Text style={rowStyles.date}>{dateStr}</Text>
      </View>
    </TouchableOpacity>
  );
}

const DELETE_WIDTH = 72;

const swipeStyles = StyleSheet.create({
  deleteBtn: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: DELETE_WIDTH,
    backgroundColor: Colors.danger,
  },
  deleteTouchable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

function TrashIcon() {
  return (
    <View style={{ width: 18, height: 22 }}>
      {/* Handle */}
      <View style={{ position: 'absolute', top: 0, left: 5, width: 8, height: 2, borderRadius: 1, backgroundColor: '#fff' }} />
      {/* Lid */}
      <View style={{ position: 'absolute', top: 4, left: 0, right: 0, height: 2, borderRadius: 1, backgroundColor: '#fff' }} />
      {/* Body */}
      <View style={{ position: 'absolute', top: 8, left: 1, right: 1, bottom: 0, borderWidth: 1.5, borderColor: '#fff', borderRadius: 2 }} />
      {/* Lines */}
      <View style={{ position: 'absolute', top: 11, bottom: 3, left: 5, width: 1.5, borderRadius: 1, backgroundColor: '#fff' }} />
      <View style={{ position: 'absolute', top: 11, bottom: 3, left: 8.5, width: 1.5, borderRadius: 1, backgroundColor: '#fff' }} />
      <View style={{ position: 'absolute', top: 11, bottom: 3, left: 12, width: 1.5, borderRadius: 1, backgroundColor: '#fff' }} />
    </View>
  );
}

function SwipeableVehicleRow({
  vehicle,
  onPress,
  onDelete,
}: {
  vehicle: SavedVehicle;
  onPress: () => void;
  onDelete: () => void;
}) {
  const translateX = useSharedValue(0);
  const isOpenRef = useRef(false);

  const panGesture = Gesture.Pan()
    .runOnJS(true)
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      translateX.value = Math.max(-DELETE_WIDTH, Math.min(0, e.translationX));
    })
    .onEnd((e) => {
      const shouldOpen = e.translationX < -DELETE_WIDTH * 0.4 || e.velocityX < -400;
      isOpenRef.current = shouldOpen;
      translateX.value = withSpring(shouldOpen ? -DELETE_WIDTH : 0, { damping: 20, stiffness: 200 });
    });

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const deleteStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(translateX.value, [-DELETE_WIDTH, 0], [0, DELETE_WIDTH]) }],
  }));

  function handleRowPress() {
    if (isOpenRef.current) {
      isOpenRef.current = false;
      translateX.value = withSpring(0, { damping: 20, stiffness: 200 });
    } else {
      onPress();
    }
  }

  return (
    <View>
      <Animated.View style={[swipeStyles.deleteBtn, deleteStyle]}>
        <TouchableOpacity style={swipeStyles.deleteTouchable} onPress={onDelete} activeOpacity={0.75}>
          <TrashIcon />
        </TouchableOpacity>
      </Animated.View>
      <GestureDetector gesture={panGesture}>
        <Animated.View style={rowStyle}>
          <VehicleRow vehicle={vehicle} onPress={handleRowPress} />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function EmptyVehicles() {
  return (
    <View style={emptyStyles.wrap}>
      <View style={emptyStyles.card}>
        <SkeletonRow opacity={0.45} />
        <SkeletonRow opacity={0.28} />
        <SkeletonRow opacity={0.14} />
      </View>
      <Text style={emptyStyles.title}>Sin vehículos asignados</Text>
      <Text style={emptyStyles.desc}>
        Aún no tienes vehículos en la cola de hoy. Añade uno manualmente o espera a que el coordinador los asigne.
      </Text>
    </View>
  );
}

export default function MenuScreen() {
  const savedVehicles = useVehicleStore((s) => s.savedVehicles);
  const fetchFromApi = useVehicleStore((s) => s.fetchFromApi);
  const removeVehicle = useVehicleStore((s) => s.removeVehicle);
  const isFetching = useVehicleStore((s) => s.isFetching);
  const fetchError = useVehicleStore((s) => s.fetchError);

  const [deletedBanner, setDeletedBanner] = useState(false);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showDeletedBanner() {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    setDeletedBanner(true);
    dismissTimerRef.current = setTimeout(() => setDeletedBanner(false), 2500);
  }

  function confirmDelete(id: string) {
    Alert.alert(
      'Eliminar vehículo',
      '¿Estás seguro que deseas eliminar este vehículo? Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            removeVehicle(id);
            showDeletedBanner();
            deleteVehicle(id).catch((e: unknown) => {
              console.error('Delete vehicle failed:', e);
            });
          },
        },
      ],
    );
  }

  useFocusEffect(
    useCallback(() => {
      fetchFromApi();
    }, [fetchFromApi]),
  );

  const [activeTab, setActiveTab] = useState('Todos');
  const [search, setSearch] = useState('');

  const filtered = savedVehicles.filter((v) => {
    const matchesTab = activeTab === 'Todos' || getVehicleStatus(v) === TAB_STATUS[activeTab];
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      [v.make, v.model, v.chassisNumber, v.licensePlate].some((f) =>
        f?.toLowerCase().includes(q),
      );
    return matchesTab && matchesSearch;
  });

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>
          Sen<Text style={styles.logoAccent}>na</Text>
        </Text>
        <View style={styles.studioPill}>
          <Text style={styles.studioText}>Estudio B</Text>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <TextInput
          style={styles.search}
          placeholder="Buscar por VIN o modelo…"
          placeholderTextColor={Colors.textMuted}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {isFetching && (
          <ActivityIndicator
            size="small"
            color={Colors.accent}
            style={styles.searchSpinner}
          />
        )}
      </View>

      {fetchError != null && (
        <TouchableOpacity style={styles.errorBanner} onPress={() => fetchFromApi()} activeOpacity={0.8}>
          <Text style={styles.errorBannerText}>{fetchError} · Tocar para reintentar</Text>
        </TouchableOpacity>
      )}

      {deletedBanner && (
        <View style={styles.bannerWrap}>
          <StatusBanner
            variant="success"
            message="Vehículo eliminado correctamente"
            onDismiss={() => setDeletedBanner(false)}
          />
        </View>
      )}

      {/* Filter tabs */}
      <FilterTabs tabs={TABS} active={activeTab} onChange={setActiveTab} />

      {/* Vehicle list */}
      <FlatList
        data={filtered}
        keyExtractor={(v) => v.id}
        renderItem={({ item }) => (
          <SwipeableVehicleRow
            vehicle={item}
            onPress={() =>
              router.push({ pathname: '/(app)/vehicle-detail', params: { id: item.id } })
            }
            onDelete={() => confirmDelete(item.id)}
          />
        )}
        ListEmptyComponent={<EmptyVehicles />}
        contentContainerStyle={styles.listContent}
        style={styles.list}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={isFetching}
            onRefresh={fetchFromApi}
            tintColor={Colors.accent}
            colors={[Colors.accent]}
          />
        }
      />

      {/* CTA */}
      <View style={styles.ctaWrap}>
        <TouchableOpacity
          style={styles.ctaBtn}
          onPress={() => router.push('/(app)/create-vehicle')}
          activeOpacity={0.8}
        >
          <Text style={styles.ctaBtnText}>+ Nuevo vehículo</Text>
        </TouchableOpacity>
      </View>

      <BottomNav active="vehicles" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.base,
  },
  logo: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 24,
    letterSpacing: -0.5,
    color: Colors.textPrimary,
  },
  logoAccent: { color: Colors.accent },
  studioPill: {
    backgroundColor: 'rgba(14,165,233,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(14,165,233,0.20)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: 5,
  },
  studioText: { fontFamily: FontFamily.mono, fontSize: 11, color: Colors.accent, letterSpacing: 0.5 },
  searchWrap: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm, position: 'relative' },
  search: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    fontFamily: FontFamily.mono,
    fontSize: 13,
    color: Colors.textPrimary,
    ...Shadow.sm,
  },
  searchSpinner: { position: 'absolute', right: Spacing['2xl'] + 8, top: 10 },
  errorBanner: {
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.sm,
    backgroundColor: Colors.danger,
    borderRadius: Radius.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
  },
  errorBannerText: { fontFamily: FontFamily.mono, fontSize: 12, color: Colors.white, textAlign: 'center' },
  bannerWrap: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  list: { flex: 1 },
  listContent: { flexGrow: 1, paddingBottom: Spacing.sm },
  separator: { height: 1, backgroundColor: Colors.border, marginLeft: Spacing.base + 4 },
  ctaWrap: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.base },
  ctaBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  ctaBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
});

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
  },
  bar: { width: 4, height: 48, borderRadius: 2, flexShrink: 0 },
  info: { flex: 1, gap: 3 },
  name: { ...TextStyle.cardTitle, color: Colors.textPrimary },
  vin: { ...TextStyle.monoSmall, color: Colors.textMuted },
  right: { alignItems: 'flex-end', gap: 4 },
  shots: { ...TextStyle.monoSmall, color: Colors.textSecondary },
  date: { ...TextStyle.monoSmall, color: Colors.textMuted },
});

const emptyStyles = StyleSheet.create({
  wrap: { flex: 1, padding: Spacing.xl, gap: Spacing.base },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadow.sm,
  },
  title: { ...TextStyle.heading3, color: Colors.textPrimary, textAlign: 'center', marginTop: Spacing.base },
  desc: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22 },
});
