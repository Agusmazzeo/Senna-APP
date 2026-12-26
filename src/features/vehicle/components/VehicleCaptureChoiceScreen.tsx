import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { useCaptureSessionStore } from '@store/index';

interface CaptureOption {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
  primary?: boolean;
}

export function VehicleCaptureChoiceScreen() {
  const vehicleID = useCaptureSessionStore((s) => s.vehicleID);

  const options: CaptureOption[] = [
    {
      id: 'video',
      icon: '⬤',
      title: 'Video 360°',
      subtitle: 'Grabá un recorrido completo del vehículo en video',
      onPress: () => router.replace({
        pathname: '/(app)/record',
        params: vehicleID != null ? { vehicleId: vehicleID } : {},
      }),
      primary: true,
    },
    {
      id: 'shotlist',
      icon: '◈',
      title: 'Lista de Fotos',
      subtitle: 'Tomá fotos de cada ángulo según la lista de capturas',
      onPress: () => router.replace('/(app)/photo-shotlist'),
      primary: true,
    },
    {
      id: 'skip',
      icon: '◎',
      title: 'Omitir por ahora',
      subtitle: 'Podés capturar el vehículo más tarde desde el menú',
      onPress: () => vehicleID != null
        ? router.replace({ pathname: '/(app)/vehicle-detail', params: { id: vehicleID } })
        : router.replace('/(app)/menu'),
    },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.successIcon}>✓</Text>
          <Text style={styles.title}>¡Vehículo creado!</Text>
          <Text style={styles.subtitle}>¿Querés capturarlo ahora?</Text>
        </View>
        <View style={styles.options}>
          {options.map((opt) => (
            <TouchableOpacity
              key={opt.id}
              style={[styles.card, opt.primary === true && styles.cardPrimary]}
              onPress={opt.onPress}
              activeOpacity={0.7}
            >
              <Text style={[styles.cardIcon, opt.primary === true && styles.cardIconPrimary]}>{opt.icon}</Text>
              <View style={styles.cardText}>
                <Text style={[styles.cardTitle, opt.primary === true && styles.cardTitlePrimary]}>{opt.title}</Text>
                <Text style={styles.cardSubtitle}>{opt.subtitle}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: { flex: 1, paddingHorizontal: Spacing.xl, paddingTop: Spacing['3xl'], paddingBottom: Spacing.xl },
  header: { alignItems: 'center', marginBottom: Spacing['3xl'] },
  successIcon: { fontSize: 56, color: Colors.success, marginBottom: Spacing.base },
  title: { ...TextStyle.heading1, color: Colors.textPrimary, marginBottom: Spacing.sm },
  subtitle: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center' },
  options: { gap: Spacing.base },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.base,
    ...Shadow.card,
  },
  cardPrimary: { borderColor: Colors.accent, backgroundColor: Colors.accentLight },
  cardIcon: { fontSize: 24, color: Colors.textMuted, width: 32, textAlign: 'center' },
  cardIconPrimary: { color: Colors.accent },
  cardText: { flex: 1 },
  cardTitle: { ...TextStyle.cardTitle, color: Colors.textPrimary, marginBottom: 2 },
  cardTitlePrimary: { color: Colors.accentDark },
  cardSubtitle: { ...TextStyle.bodySmall, color: Colors.textSecondary },
  chevron: { fontSize: 20, color: Colors.textMuted },
});
