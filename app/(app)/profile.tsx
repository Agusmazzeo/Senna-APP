import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useVehicleStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';

// PoC: mock user data — replace with real auth in Phase 3
const MOCK_USER = {
  name: 'Usuario Demo',
  email: 'demo@senna.app',
  role: 'Inspector',
};

export default function ProfileScreen() {
  const vehicleCount = useVehicleStore((s) => s.savedVehicles.length);
  const initials = MOCK_USER.name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Volver</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Perfil</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Avatar */}
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.userName}>{MOCK_USER.name}</Text>
          <Text style={styles.userEmail}>{MOCK_USER.email}</Text>
          <View style={styles.roleBadge}>
            <Text style={styles.roleBadgeText}>{MOCK_USER.role}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{vehicleCount}</Text>
            <Text style={styles.statLabel}>Vehículos{'\n'}Registrados</Text>
          </View>
        </View>

        {/* Info rows */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>CUENTA</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Nombre</Text>
            <Text style={styles.infoValue}>{MOCK_USER.name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{MOCK_USER.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Rol</Text>
            <Text style={styles.infoValue}>{MOCK_USER.role}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>APLICACIÓN</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Versión</Text>
            <Text style={styles.infoValue}>PoC v0.1.0</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Entorno</Text>
            <Text style={styles.infoValue}>Desarrollo</Text>
          </View>
        </View>

        {/* Sign out */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={() => router.replace('/')}
          activeOpacity={0.8}
        >
          <Text style={styles.signOutText}>Cerrar sesión</Text>
        </TouchableOpacity>

        <Text style={styles.note}>PoC — autenticación omitida</Text>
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
  backText: { ...TextStyle.body, color: Colors.accent, width: 60 },
  screenTitle: { ...TextStyle.heading3, color: Colors.textPrimary },

  scroll: { padding: Spacing.xl, paddingBottom: Spacing['5xl'] },

  avatarSection: {
    alignItems: 'center',
    marginBottom: Spacing['2xl'],
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.base,
    ...Shadow.md,
  },
  avatarText: {
    ...TextStyle.heading1,
    color: Colors.white,
    fontSize: 28,
  },
  userName: { ...TextStyle.heading2, color: Colors.textPrimary, marginBottom: Spacing.xs },
  userEmail: { ...TextStyle.body, color: Colors.textSecondary, marginBottom: Spacing.sm },
  roleBadge: {
    backgroundColor: Colors.accentLight,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
  },
  roleBadgeText: { ...TextStyle.bodySmall, color: Colors.accent },

  statsRow: {
    flexDirection: 'row',
    gap: Spacing.base,
    marginBottom: Spacing.xl,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    padding: Spacing.base,
    alignItems: 'center',
    ...Shadow.card,
  },
  statValue: { ...TextStyle.heading1, color: Colors.accent },
  statLabel: { ...TextStyle.bodySmall, color: Colors.textSecondary, textAlign: 'center', marginTop: Spacing.xs },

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
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  infoLabel: { ...TextStyle.body, color: Colors.textSecondary },
  infoValue: { ...TextStyle.body, color: Colors.textPrimary },

  signOutBtn: {
    backgroundColor: Colors.danger,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.lg,
    alignItems: 'center',
    marginTop: Spacing.base,
    ...Shadow.sm,
  },
  signOutText: { ...TextStyle.ctaLarge, color: Colors.white },

  note: { ...TextStyle.caption, color: Colors.textMuted, textAlign: 'center', marginTop: Spacing.base },
});
