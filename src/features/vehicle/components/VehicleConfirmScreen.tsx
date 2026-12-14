import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useVehicleStore, useCaptureSessionStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { LicensePlate } from './LicensePlate';
import type { VehicleDraft, VehicleFormData, SavedVehicle } from '../types';
import { createVehicle } from '../services/vehicleApiService';
import { toSavedVehicle } from '../types';
import { ApiError } from '@shared/api';

type SubmitState = 'idle' | 'submitting' | 'success' | 'error';

function FieldRow({
  label, value, isEditing, onChangeText,
}: {
  label: string;
  value?: string | undefined;
  isEditing?: boolean;
  onChangeText?: (text: string) => void;
}) {
  if (!isEditing && (value == null || value === '')) return null;
  return (
    <View style={rowStyles.row}>
      <Text style={rowStyles.label}>{label}</Text>
      {isEditing ? (
        <TextInput
          style={rowStyles.input}
          value={value ?? ''}
          onChangeText={onChangeText}
          placeholder="—"
          placeholderTextColor={Colors.textMuted}
        />
      ) : (
        <Text style={rowStyles.value}>{value ?? ''}</Text>
      )}
    </View>
  );
}
const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  label: { ...TextStyle.body, color: Colors.textSecondary, flex: 1 },
  value: { ...TextStyle.body, color: Colors.textPrimary, flex: 2, textAlign: 'right' },
  input: {
    ...TextStyle.body,
    color: Colors.textPrimary,
    flex: 2,
    textAlign: 'right',
    borderBottomWidth: 1.5,
    borderBottomColor: Colors.accent,
    paddingVertical: Spacing.xs,
  },
});

export function VehicleConfirmScreen() {
  const draft = useVehicleStore((s) => s.draft);
  const setDraft = useVehicleStore((s) => s.setDraft);
  const clearDraft = useVehicleStore((s) => s.clearDraft);
  const addVehicle = useVehicleStore((s) => s.addVehicle);
  const [submitState, setSubmitState] = useState<SubmitState>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [localDraft, setLocalDraft] = useState<VehicleDraft>({ ...draft });

  const isCardScan = draft.entryMethod === 'card_scan';
  const display = isCardScan ? localDraft : draft;

  function set(key: keyof VehicleDraft, value: string) {
    setLocalDraft((prev) => ({ ...prev, [key]: value || undefined }));
  }

  function handleSaveEdits() {
    setDraft(localDraft);
    setIsEditing(false);
  }

  function handleCancelEdits() {
    setLocalDraft({ ...draft });
    setIsEditing(false);
  }

  async function handleCreate() {
    setSubmitState('submitting');
    setErrorMessage(null);
    try {
      const apiVehicle = await createVehicle(draft);
      const saved = toSavedVehicle(apiVehicle);
      addVehicle(saved);
      clearDraft();
      useCaptureSessionStore.getState().setVehicleID(apiVehicle.id);
      setSubmitState('success');
      setTimeout(() => {
        router.replace('/(app)/vehicle-capture-choice');
      }, 800);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrorMessage('Sesión expirada. Iniciá sesión nuevamente.');
      } else {
        setErrorMessage('No se pudo crear el vehículo. Intentá de nuevo.');
      }
      setSubmitState('error');
    }
  }

  if (submitState === 'success') {
    return (
      <SafeAreaView style={[styles.safe, styles.successContainer]}>
        <Text style={styles.successIcon}>✓</Text>
        <Text style={styles.successTitle}>Vehículo creado</Text>
        <Text style={styles.successSubtitle}>Redirigiendo al menú…</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        {isCardScan && isEditing ? (
          <TouchableOpacity onPress={handleCancelEdits}>
            <Text style={styles.backText}>Cancelar</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backText}>
              {isCardScan ? '‹ Reintentar' : '‹ Editar'}
            </Text>
          </TouchableOpacity>
        )}

        <Text style={styles.screenTitle}>Confirmar Datos</Text>

        {isCardScan ? (
          isEditing ? (
            <TouchableOpacity onPress={handleSaveEdits}>
              <Text style={styles.editActionText}>Guardar</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity onPress={() => setIsEditing(true)}>
              <Text style={styles.editActionText}>Editar</Text>
            </TouchableOpacity>
          )
        ) : (
          <View style={{ width: 60 }} />
        )}
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.methodBadge}>
          <Text style={styles.methodText}>
            {isCardScan ? '◉ Escaneado desde Cédula' : '✎ Carga manual'}
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>IDENTIFICACIÓN</Text>
          {!isEditing && display.licensePlate ? (
            <View style={styles.platePreview}>
              <LicensePlate plate={display.licensePlate} compact />
            </View>
          ) : (
            <FieldRow label="Patente" value={display.licensePlate} isEditing={isEditing} onChangeText={(v) => set('licensePlate', v)} />
          )}
          <FieldRow label="Cédula" value={display.cedula} isEditing={isEditing} onChangeText={(v) => set('cedula', v)} />
          <FieldRow label="Chasis" value={display.chassisNumber} isEditing={isEditing} onChangeText={(v) => set('chassisNumber', v)} />
          <FieldRow label="Motor" value={display.engineNumber} isEditing={isEditing} onChangeText={(v) => set('engineNumber', v)} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>VEHÍCULO</Text>
          <FieldRow label="Año" value={display.year != null ? String(display.year) : undefined} isEditing={isEditing} onChangeText={(v) => setLocalDraft((prev) => ({ ...prev, year: v ? parseInt(v, 10) || undefined : undefined }))} />
          <FieldRow label="Marca" value={display.make} isEditing={isEditing} onChangeText={(v) => set('make', v)} />
          <FieldRow label="Modelo" value={display.model} isEditing={isEditing} onChangeText={(v) => set('model', v)} />
          <FieldRow label="Versión" value={display.trim} isEditing={isEditing} onChangeText={(v) => set('trim', v)} />
          <FieldRow label="Carrocería" value={display.bodyType} isEditing={isEditing} onChangeText={(v) => set('bodyType', v)} />
          <FieldRow label="Color" value={display.color} isEditing={isEditing} onChangeText={(v) => set('color', v)} />
          <FieldRow label="Uso" value={display.use} isEditing={isEditing} onChangeText={(v) => set('use', v)} />
        </View>

        {(display.odometer != null || isEditing) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ESTADO</Text>
            <FieldRow
              label="Odómetro (km)"
              value={isEditing
                ? (display.odometer != null ? String(display.odometer) : undefined)
                : `${display.odometer!.toLocaleString('es-AR')} km`}
              isEditing={isEditing}
              onChangeText={(v) => setLocalDraft((prev) => ({
                ...prev,
                odometer: v ? parseInt(v, 10) || undefined : undefined,
              }))}
            />
          </View>
        )}

        {submitState === 'error' && errorMessage && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {!isEditing && (
          <TouchableOpacity
            style={[styles.cta, submitState === 'submitting' && styles.ctaSubmitting]}
            onPress={handleCreate}
            disabled={submitState === 'submitting'}
            activeOpacity={0.8}
          >
            {submitState === 'submitting' ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.ctaText}>Crear Vehículo</Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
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
  backText: { ...TextStyle.body, color: Colors.accent, width: 80 },
  editActionText: { ...TextStyle.body, color: Colors.accent, width: 60, textAlign: 'right' },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  scroll: { padding: Spacing.xl, paddingBottom: Spacing['5xl'] },
  methodBadge: {
    backgroundColor: Colors.accentLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    alignSelf: 'flex-start',
    marginBottom: Spacing.xl,
  },
  methodText: { ...TextStyle.bodySmall, color: Colors.accent },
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
  cta: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.xl,
    ...Shadow.md,
  },
  ctaSubmitting: { backgroundColor: Colors.accentLight },
  ctaText: { ...TextStyle.ctaLarge, color: Colors.white },

  errorBanner: {
    backgroundColor: Colors.dangerLight,
    borderRadius: Radius.md,
    padding: Spacing.base,
    marginTop: Spacing.base,
  },
  errorText: { ...TextStyle.body, color: Colors.dangerText },

  platePreview: {
    alignItems: 'center',
    paddingVertical: Spacing.base,
  },
  successContainer: { justifyContent: 'center', alignItems: 'center', gap: Spacing.base },
  successIcon: { fontSize: 72, color: Colors.success },
  successTitle: { ...TextStyle.heading1, color: Colors.textPrimary },
  successSubtitle: { ...TextStyle.body, color: Colors.textSecondary },
});
