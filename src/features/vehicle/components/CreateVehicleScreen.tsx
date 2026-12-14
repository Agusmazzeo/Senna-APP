import React, { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

export function CreateVehicleScreen() {
  const clearDraft = useVehicleStore((s) => s.clearDraft);

  useEffect(() => {
    clearDraft();
  }, [clearDraft]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Menú</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Nuevo Vehículo</Text>
          <Text style={styles.subtitle}>¿Cómo querés cargar los datos?</Text>
        </View>

        <View style={styles.cards}>
          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push('/(app)/vehicle-scan')}
            activeOpacity={0.7}
          >
            <Text style={styles.cardIcon}>⬛</Text>
            <Text style={styles.cardTitle}>Escanear Cédula</Text>
            <Text style={styles.cardSubtitle}>
              Fotografiá la Cédula Verde del vehículo y extraemos los datos automáticamente
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.card}
            onPress={() => router.push('/(app)/vehicle-manual')}
            activeOpacity={0.7}
          >
            <Text style={styles.cardIcon}>✎</Text>
            <Text style={styles.cardTitle}>Carga Manual</Text>
            <Text style={styles.cardSubtitle}>
              Ingresá el año, marca, modelo y versión seleccionando de nuestro catálogo
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: { flex: 1, paddingHorizontal: Spacing.xl, paddingTop: Spacing.base },
  back: { paddingVertical: Spacing.sm, marginBottom: Spacing.lg },
  backText: { ...TextStyle.body, color: Colors.accent },
  header: { marginBottom: Spacing['3xl'] },
  title: { ...TextStyle.heading1, color: Colors.textPrimary },
  subtitle: { ...TextStyle.body, color: Colors.textSecondary, marginTop: Spacing.sm },
  cards: { gap: Spacing.base },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.xl,
    ...Shadow.card,
  },
  cardIcon: { fontSize: 28, marginBottom: Spacing.md },
  cardTitle: { ...TextStyle.heading3, color: Colors.textPrimary, marginBottom: Spacing.sm },
  cardSubtitle: { ...TextStyle.body, color: Colors.textSecondary },
});
