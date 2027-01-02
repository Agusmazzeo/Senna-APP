import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { useVehicleCatalog } from '../hooks/useVehicleCatalog';
import { PickerModal } from './PickerModal';
import { COLORS, COLOR_HEX_MAP, fetchVehicleConfiguration } from '../services/catalogService';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import { isValidPlate, normalizePlateInput, isValidPlatePrefix } from '../utils/plateUtils';
import { LicensePlate } from './LicensePlate';

function ColorDot({ colorName }: { colorName: string | number }) {
  const hex = COLOR_HEX_MAP[String(colorName)];
  if (!hex) return null;
  return (
    <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: hex, borderWidth: 1, borderColor: Colors.border, marginRight: Spacing.sm }} />
  );
}

export function ManualEntryScreen() {
  const insets = useSafeAreaInsets();
  const setDraft = useVehicleStore((s) => s.setDraft);
  const removeCatalogConfig = useVehicleStore((s) => s.removeCatalogConfig);

  const [year, setYear] = useState<number | undefined>();
  const [make, setMake] = useState<string | undefined>();
  const [model, setModel] = useState<string | undefined>();
  const [trim, setTrim] = useState<string | undefined>();
  const [color, setColor] = useState<string | undefined>();
  const [licensePlate, setLicensePlate] = useState('');
  const [odometer, setOdometer] = useState('');
  const [plateError, setPlateError] = useState<string | null>(null);
  const [plateFocused, setPlateFocused] = useState(false);
  const [configLoading, setConfigLoading] = useState(false);
  const latestTrimRef = useRef<string | null>(null);
  const plateInputRef = useRef<TextInputInstance>(null);

  const { years, makes, models, trims } = useVehicleCatalog(year, make, model);

  const canContinue =
    year != null && make != null && model != null &&
    licensePlate.trim().length > 0 && isValidPlate(licensePlate);

  function handleYearSelect(y: number) {
    setYear(y);
    setMake(undefined);
    setModel(undefined);
    setTrim(undefined);
    removeCatalogConfig();
  }

  function handleMakeSelect(m: string) {
    setMake(m);
    setModel(undefined);
    setTrim(undefined);
    removeCatalogConfig();
  }

  function handleModelSelect(m: string) {
    setModel(m);
    setTrim(undefined);
    removeCatalogConfig();
  }

  async function handleTrimSelect(value: string) {
    setTrim(value);
    latestTrimRef.current = value;

    if (!year || !make || !model) return;

    setConfigLoading(true);
    try {
      const config = await fetchVehicleConfiguration(make, model, value, year);
      if (latestTrimRef.current !== value) return;
      if (config) {
        setDraft({ trim: value, catalogConfig: config });
      } else {
        setDraft({ trim: value });
      }
    } catch (err) {
      console.warn('Failed to fetch vehicle configuration:', err);
      setDraft({ trim: value });
    } finally {
      if (latestTrimRef.current === value) {
        setConfigLoading(false);
      }
    }
  }

  function handleContinue() {
    setDraft({
      year,
      make,
      model,
      trim,
      color,
      licensePlate: licensePlate.trim().toUpperCase(),
      odometer: odometer ? parseInt(odometer, 10) : undefined,
      entryMethod: 'manual',
    });
    router.push('/(app)/vehicle-confirm');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.backText}>‹ Volver</Text>
          </TouchableOpacity>
          <Text style={styles.screenTitle}>Carga Manual</Text>
          <View style={{ width: 60 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.form}
          keyboardShouldPersistTaps="handled"
        >
          <PickerModal
            label="Año"
            value={year}
            options={years}
            onSelect={handleYearSelect}
            placeholder="Seleccioná el año"
          />
          <PickerModal
            label="Marca"
            value={make}
            options={makes}
            onSelect={handleMakeSelect}
            disabled={year == null}
            placeholder={year == null ? 'Primero seleccioná el año' : 'Seleccioná la marca'}
          />
          <PickerModal
            label="Modelo"
            value={model}
            options={models}
            onSelect={handleModelSelect}
            disabled={make == null}
            placeholder={make == null ? 'Primero seleccioná la marca' : 'Seleccioná el modelo'}
          />
          <PickerModal
            label="Versión"
            value={trim}
            options={trims}
            onSelect={handleTrimSelect}
            disabled={model == null}
            placeholder={
              model == null
                ? 'Primero seleccioná el modelo'
                : trims.length === 0
                ? 'Sin versiones disponibles'
                : 'Seleccioná la versión (opcional)'
            }
          />
          {configLoading && (
            <ActivityIndicator size="small" style={{ marginTop: 4 }} color="#666" />
          )}
          <PickerModal
            label="Color"
            value={color}
            options={COLORS}
            onSelect={setColor}
            placeholder="Seleccioná el color (opcional)"
            renderPrefix={(opt) => <ColorDot colorName={opt} />}
          />

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>PATENTE *</Text>
            {/* blur() + rAF(focus()) forces a proper focus cycle on Android — prevents
                the case where the keyboard was dismissed but the input is still "focused",
                which makes a plain focus() call a no-op. */}
            <TouchableOpacity
              onPress={() => {
                plateInputRef.current?.blur();
                requestAnimationFrame(() => plateInputRef.current?.focus());
              }}
              activeOpacity={0.9}
              style={[styles.plateWrap, plateFocused && styles.plateWrapFocused]}
            >
              <LicensePlate plate={licensePlate} compact />
            </TouchableOpacity>
            {/* height:1 in flow (not absolute) so Android can locate it for keyboard scroll */}
            <TextInput
              ref={plateInputRef}
              style={styles.hiddenPlateInput}
              value={licensePlate}
              onChangeText={(text) => {
                const normalized = normalizePlateInput(text);
                if (!isValidPlatePrefix(normalized)) return;
                setLicensePlate(normalized);
                setPlateError(null);
              }}
              onFocus={() => setPlateFocused(true)}
              onBlur={() => {
                setPlateFocused(false);
                if (licensePlate.length > 0 && !isValidPlate(licensePlate)) {
                  setPlateError('Formato inválido. Usá AAA 123 (vieja) o AA 123 BB (Mercosur)');
                }
              }}
              autoCapitalize="characters"
              autoCorrect={false}
              caretHidden
            />
            {plateError != null && (
              <Text style={styles.fieldError}>{plateError}</Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>ODÓMETRO (km) — opcional</Text>
            <TextInput
              style={styles.input}
              value={odometer}
              onChangeText={setOdometer}
              placeholder="Ej: 45000"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numeric"
            />
          </View>

        </ScrollView>

        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.base }]}>
          <TouchableOpacity
            style={[styles.cta, !canContinue && styles.ctaDisabled]}
            onPress={handleContinue}
            disabled={!canContinue}
            activeOpacity={0.8}
          >
            <Text style={styles.ctaText}>Continuar →</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  backText: { ...TextStyle.body, color: Colors.accent, width: 60 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  form: { padding: Spacing.xl, paddingBottom: Spacing.base },
  field: { marginBottom: Spacing.base },
  fieldLabel: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.xs },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    ...TextStyle.body,
    color: Colors.textPrimary,
  },
  bottomBar: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.base,
    backgroundColor: Colors.canvas,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  cta: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.xl,
    ...Shadow.md,
  },
  ctaDisabled: { backgroundColor: Colors.border },
  ctaText: { ...TextStyle.ctaLarge, color: Colors.white },
  plateWrap: {
    alignItems: 'center',
    borderRadius: 11,
    borderWidth: 2,
    borderColor: 'transparent',
    marginTop: Spacing.xs,
  },
  plateWrapFocused: {
    borderColor: Colors.accent,
  },
  hiddenPlateInput: {
    height: 1,
    color: 'transparent',
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  fieldError: {
    ...TextStyle.bodySmall,
    color: Colors.danger,
    marginTop: Spacing.xs,
  },
});
