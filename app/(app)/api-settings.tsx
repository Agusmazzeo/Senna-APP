import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useApiConfigStore } from '@store/apiConfigStore';
import { development } from '../../environments/development';
import { localDevCatalog } from '../../environments/local-dev-catalog';
import { Colors, TextStyle, Spacing, Radius, Shadow, FontFamily } from '@shared/ui';

const PRESETS = [
  {
    key: 'remote',
    label: 'Remote',
    description: 'senna-api + catalog (deployed)',
    sennaApiUrl: development.apiBaseUrl,
    catalogApiUrl: development.catalogBaseUrl,
  },
  {
    key: 'local-senna',
    label: 'Local senna-api',
    description: 'localhost:8000 + remote catalog',
    sennaApiUrl: localDevCatalog.apiBaseUrl,
    catalogApiUrl: localDevCatalog.catalogBaseUrl,
  },
];

export default function ApiSettingsScreen() {
  const router = useRouter();
  const { sennaApiUrl, catalogApiUrl, setSennaApiUrl, setCatalogApiUrl } = useApiConfigStore();

  const activeKey = PRESETS.find(
    (p) => p.sennaApiUrl === sennaApiUrl && p.catalogApiUrl === catalogApiUrl,
  )?.key ?? null;

  function applyPreset(preset: typeof PRESETS[number]) {
    setSennaApiUrl(preset.sennaApiUrl);
    setCatalogApiUrl(preset.catalogApiUrl);
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll}>

        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.back}>‹ Volver</Text>
          </TouchableOpacity>
          <Text style={styles.title}>Entorno API</Text>
          <View style={styles.spacer} />
        </View>

        <Text style={styles.sectionLabel}>SELECCIONAR ENTORNO</Text>

        <View style={styles.card}>
          {PRESETS.map((preset, i) => {
            const isActive = preset.key === activeKey;
            const isLast = i === PRESETS.length - 1;
            return (
              <TouchableOpacity
                key={preset.key}
                style={[styles.row, !isLast && styles.rowBorder]}
                onPress={() => applyPreset(preset)}
                activeOpacity={0.7}
              >
                <View style={styles.rowText}>
                  <Text style={[styles.rowLabel, isActive && styles.rowLabelActive]}>
                    {preset.label}
                  </Text>
                  <Text style={styles.rowDesc}>{preset.description}</Text>
                </View>
                <View style={[styles.radio, isActive && styles.radioActive]}>
                  {isActive && <View style={styles.radioDot} />}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.sectionLabel}>URLS ACTIVAS</Text>

        <View style={styles.card}>
          <View style={styles.urlRow}>
            <Text style={styles.urlKey}>senna-api</Text>
            <Text style={styles.urlValue} numberOfLines={1}>{sennaApiUrl}</Text>
          </View>
          <View style={[styles.urlRow, styles.rowBorder]}>
            <Text style={styles.urlKey}>catalog</Text>
            <Text style={styles.urlValue} numberOfLines={1}>{catalogApiUrl}</Text>
          </View>
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  scroll: { padding: Spacing.xl, paddingBottom: Spacing.xl },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  back: { fontFamily: FontFamily.sans, fontSize: 16, color: Colors.accent },
  title: { fontFamily: FontFamily.sansBold, fontSize: 17, color: Colors.textPrimary },
  spacer: { width: 60 },

  sectionLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    color: Colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
    marginTop: Spacing.base,
    paddingHorizontal: 2,
  },

  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginBottom: Spacing.sm,
    ...Shadow.sm,
  },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    gap: Spacing.base,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  rowText: { flex: 1, gap: 3 },
  rowLabel: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.textPrimary },
  rowLabelActive: { color: Colors.accent },
  rowDesc: { fontFamily: FontFamily.mono, fontSize: 11, color: Colors.textMuted },

  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: Colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.accent },

  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
  },
  urlKey: { fontFamily: FontFamily.mono, fontSize: 11, color: Colors.textMuted, width: 72 },
  urlValue: { fontFamily: FontFamily.mono, fontSize: 12, color: Colors.textSecondary, flex: 1 },
});
