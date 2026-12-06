import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { VEHICLE_GUIDES } from '@features/vehicle-guides/data/angles';
import type { VehicleAngle } from '@features/vehicle-guides';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

const ANGLE_LABELS_ES: Record<VehicleAngle, string> = {
  'front-34':       'Frente 3/4',
  'driver-side':    'Lateral conductor',
  'rear-34':        'Atrás 3/4',
  'passenger-side': 'Lateral acompañante',
  'front-straight': 'Frente derecho',
  'rear-straight':  'Atrás derecho',
  'dashboard':      'Tablero',
  'odometer':       'Odómetro',
  'vin':            'VIN / Chasis',
};

const ANGLE_INSTRUCTIONS_ES: Partial<Record<VehicleAngle, string>> = {
  'front-34':       'Posicioná el vehículo en 45°. Frente y lado conductor visibles.',
  'driver-side':    'Encuadrá el perfil lateral completo. Las cuatro ruedas visibles.',
  'rear-34':        'Posicioná el vehículo en 45°. Atrás y lado acompañante visibles.',
  'passenger-side': 'Espejo del lateral conductor.',
  'front-straight': 'Frente centrado. Parrilla al centro del cuadro.',
  'rear-straight':  'Atrás centrado. Insignia al centro.',
  'dashboard':      'Fotografiá el tablero desde el asiento del conductor.',
  'odometer':       'Acercate al odómetro. El kilometraje debe ser legible.',
  'vin':            'Fotografiá la placa del VIN o número de chasis.',
};

const SHOTLIST_ANGLES: VehicleAngle[] = [
  'front-34', 'driver-side', 'rear-34', 'passenger-side',
  'front-straight', 'rear-straight', 'dashboard', 'odometer',
];

interface ShotRow { angle: VehicleAngle; label: string; instructions: string; }

const SHOT_ROWS: ShotRow[] = SHOTLIST_ANGLES.map((angle) => ({
  angle,
  label: ANGLE_LABELS_ES[angle],
  instructions: ANGLE_INSTRUCTIONS_ES[angle] ?? VEHICLE_GUIDES[angle]?.instructions ?? '',
}));

export function PhotoShotlistScreen() {
  const [captured, setCaptured] = useState<Set<VehicleAngle>>(new Set());

  function handleCapture(angle: VehicleAngle) {
    setCaptured((prev) => new Set([...prev, angle]));
    router.push('/(app)/record');
  }

  const capturedCount = captured.size;
  const totalCount = SHOT_ROWS.length;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.replace('/(app)/menu')}>
          <Text style={styles.backText}>✕ Salir</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Lista de Fotos</Text>
        <Text style={styles.counter}>{capturedCount}/{totalCount}</Text>
      </View>
      <FlatList
        data={SHOT_ROWS}
        keyExtractor={(item) => item.angle}
        renderItem={({ item }) => {
          const done = captured.has(item.angle);
          return (
            <View style={[styles.row, done && styles.rowDone]}>
              <View style={[styles.checkCircle, done && styles.checkCircleDone]}>
                {done && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <View style={styles.rowContent}>
                <Text style={[styles.rowLabel, done && styles.rowLabelDone]}>{item.label}</Text>
                <Text style={styles.rowInstructions}>{item.instructions}</Text>
              </View>
              <TouchableOpacity
                style={[styles.captureBtn, done && styles.captureBtnDone]}
                onPress={() => handleCapture(item.angle)}
                activeOpacity={0.7}
              >
                <Text style={[styles.captureBtnText, done && styles.captureBtnTextDone]}>
                  {done ? 'Rehacer' : 'Capturar'}
                </Text>
              </TouchableOpacity>
            </View>
          );
        }}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          <TouchableOpacity style={styles.finishBtn} onPress={() => router.replace('/(app)/menu')} activeOpacity={0.8}>
            <Text style={styles.finishBtnText}>
              {capturedCount === totalCount ? '¡Listo! Volver al menú' : 'Finalizar y volver al menú'}
            </Text>
          </TouchableOpacity>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
    backgroundColor: Colors.surface, ...Shadow.sm,
  },
  backText: { ...TextStyle.body, color: Colors.accent, width: 70 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  counter: { ...TextStyle.mono, color: Colors.textSecondary, width: 40, textAlign: 'right' },
  list: { padding: Spacing.base, paddingBottom: Spacing['5xl'] },
  row: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    borderWidth: 1.5, borderColor: Colors.border,
    padding: Spacing.base, marginBottom: Spacing.sm, gap: Spacing.sm, ...Shadow.sm,
  },
  rowDone: { borderColor: Colors.successBorder, backgroundColor: Colors.successLight },
  checkCircle: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 2,
    borderColor: Colors.border, justifyContent: 'center', alignItems: 'center',
  },
  checkCircleDone: { borderColor: Colors.success, backgroundColor: Colors.success },
  checkMark: { color: Colors.white, fontSize: 14, fontWeight: 'bold' },
  rowContent: { flex: 1 },
  rowLabel: { ...TextStyle.cardTitle, color: Colors.textPrimary, marginBottom: 2 },
  rowLabelDone: { color: Colors.successText },
  rowInstructions: { ...TextStyle.bodySmall, color: Colors.textSecondary },
  captureBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.md,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, ...Shadow.sm,
  },
  captureBtnDone: { backgroundColor: Colors.border },
  captureBtnText: { ...TextStyle.cta, color: Colors.white },
  captureBtnTextDone: { color: Colors.textSecondary },
  finishBtn: {
    backgroundColor: Colors.textPrimary, borderRadius: Radius.lg,
    paddingVertical: Spacing.lg, alignItems: 'center', marginTop: Spacing.base, ...Shadow.md,
  },
  finishBtnText: { ...TextStyle.ctaLarge, color: Colors.white },
});
