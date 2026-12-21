import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuthStore } from '@store/index';
import { useSettingsStore } from '@store/settingsStore';
import { useApiConfigStore } from '@store/apiConfigStore';
import { Colors, TextStyle, Spacing, Radius, Shadow, FontFamily, BottomNav } from '@shared/ui';

const MOCK_USER = {
  name: 'Usuario Demo',
  email: 'demo@senna.app',
  role: 'Inspector',
};

function SettingRow({
  label,
  value,
  onPress,
  toggleValue,
  onToggle,
  danger,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  toggleValue?: boolean;
  onToggle?: (v: boolean) => void;
  danger?: boolean;
}) {
  return (
    <TouchableOpacity
      style={rowStyles.row}
      onPress={onPress}
      disabled={!onPress && !onToggle}
      activeOpacity={0.7}
    >
      <Text style={[rowStyles.label, danger && rowStyles.danger]}>{label}</Text>
      {onToggle != null && toggleValue != null ? (
        <Switch
          value={toggleValue}
          onValueChange={onToggle}
          trackColor={{ true: Colors.accent }}
        />
      ) : (
        <View style={rowStyles.valueRow}>
          {value != null && <Text style={rowStyles.value} numberOfLines={1}>{value}</Text>}
          {onPress != null && <Text style={rowStyles.chevron}>›</Text>}
        </View>
      )}
    </TouchableOpacity>
  );
}

function SettingGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={groupStyles.wrap}>
      <Text style={groupStyles.title}>{title}</Text>
      <View style={groupStyles.card}>{children}</View>
    </View>
  );
}

export default function ProfileScreen() {
  const clearToken = useAuthStore((s) => s.clearToken);
  const showGrid = useSettingsStore((s) => s.showGrid);
  const setShowGrid = useSettingsStore((s) => s.setShowGrid);
  const showHorizonLevel = useSettingsStore((s) => s.showHorizonLevel);
  const setShowHorizonLevel = useSettingsStore((s) => s.setShowHorizonLevel);
  const hdrMode = useSettingsStore((s) => s.hdrMode);
  const setHdrMode = useSettingsStore((s) => s.setHdrMode);
  const autoUpload = useSettingsStore((s) => s.autoUpload);
  const setAutoUpload = useSettingsStore((s) => s.setAutoUpload);
  const wifiOnly = useSettingsStore((s) => s.wifiOnly);
  const setWifiOnly = useSettingsStore((s) => s.setWifiOnly);

  const initials = MOCK_USER.name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
  const apiUrl = useApiConfigStore((s) => s.sennaApiUrl);
  const today = new Date();
  const dateStr = `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, '0')}.${String(today.getDate()).padStart(2, '0')}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Profile card */}
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.profileName}>{MOCK_USER.name}</Text>
            <Text style={styles.profileRole}>{MOCK_USER.role}</Text>
          </View>
          <View style={styles.proBadge}>
            <Text style={styles.proBadgeText}>PRO</Text>
          </View>
        </View>

        {/* Camera settings */}
        <SettingGroup title="CÁMARA">
          <SettingRow label="Resolución" value="Max (108 MP)" />
          <SettingRow label="Formato" value="JPEG" />
          <SettingRow label="Cuadrícula" toggleValue={showGrid} onToggle={setShowGrid} />
          <SettingRow label="Guía de nivel" toggleValue={showHorizonLevel} onToggle={setShowHorizonLevel} />
          <SettingRow label="Modo HDR" toggleValue={hdrMode} onToggle={setHdrMode} />
        </SettingGroup>

        {/* Shot templates */}
        <SettingGroup title="PLANTILLAS DE TOMAS">
          <SettingRow label="Plantilla activa" value="Estándar 18 tomas" onPress={() => {}} />
          <SettingRow label="Gestionar plantillas" onPress={() => {}} />
        </SettingGroup>

        {/* Upload & sync */}
        <SettingGroup title="CARGA Y SINCRONIZACIÓN">
          <SettingRow label="Subida automática" toggleValue={autoUpload} onToggle={setAutoUpload} />
          <SettingRow label="Solo por WiFi" toggleValue={wifiOnly} onToggle={setWifiOnly} />
          <SettingRow label="Entorno" value={apiUrl} onPress={() => router.push('/(app)/api-settings')} />
        </SettingGroup>

        {/* Sign out */}
        <SettingGroup title="CUENTA">
          <SettingRow
            label="Cerrar sesión"
            danger
            onPress={() => { clearToken(); router.replace('/'); }}
          />
        </SettingGroup>

        {/* Version */}
        <Text style={styles.version}>senna v1.0.0-beta · {dateStr}</Text>

      </ScrollView>

      <BottomNav active="settings" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  scroll: { padding: Spacing.xl, paddingBottom: Spacing.sm },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.base,
    marginBottom: Spacing.xl,
    gap: Spacing.base,
    ...Shadow.sm,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24,
    backgroundColor: Colors.textPrimary,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontFamily: FontFamily.sansExtraBold, fontSize: 18, color: Colors.white },
  profileInfo: { flex: 1 },
  profileName: { ...TextStyle.cardTitle, color: Colors.textPrimary },
  profileRole: { ...TextStyle.bodySmall, color: Colors.textSecondary, marginTop: 2 },
  proBadge: {
    backgroundColor: 'rgba(14,165,233,0.05)',
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: 'rgba(14,165,233,0.20)',
  },
  proBadgeText: { fontFamily: FontFamily.mono, fontSize: 10, color: Colors.accent, letterSpacing: 1 },
  version: { ...TextStyle.monoSmall, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.base },
});

const rowStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  label: { ...TextStyle.body, color: Colors.textPrimary, flex: 1 },
  danger: { color: Colors.danger },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  value: { ...TextStyle.monoSmall, color: Colors.textSecondary, maxWidth: 140, textAlign: 'right' },
  chevron: { fontSize: 20, color: Colors.textMuted },
});

const groupStyles = StyleSheet.create({
  wrap: { marginBottom: Spacing.xl },
  title: { ...TextStyle.label, color: Colors.textMuted, marginBottom: Spacing.sm, paddingHorizontal: 2 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    ...Shadow.sm,
  },
});
