import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useShotlist } from '@features/shotlist/hooks/useShotlist';
import { useCaptureSessionStore } from '@store/index';
import { Colors, TextStyle, Spacing, Radius, Shadow, FontFamily, ProgressRing } from '@shared/ui';
import type { ShotlistItem } from '@features/shotlist/types';

export function PhotoShotlistScreen() {
  const { shotlist, loading, error } = useShotlist();
  const vehicleID = useCaptureSessionStore((s) => s.vehicleID);
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const setActiveShotlistItemSlug = useCaptureSessionStore((s) => s.setActiveShotlistItemSlug);
  const setActiveItemDescription = useCaptureSessionStore((s) => s.setActiveItemDescription);
  const clearSession = useCaptureSessionStore((s) => s.clearSession);

  if (loading) {
    return (
      <SafeAreaView style={[styles.safe, styles.centered]}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.loadingText}>Cargando lista de fotos...</Text>
      </SafeAreaView>
    );
  }

  if (error || !shotlist) {
    return (
      <SafeAreaView style={[styles.safe, styles.centered]}>
        <Text style={styles.errorTitle}>No se pudo cargar la lista</Text>
        <Text style={styles.errorDetail}>{error?.message ?? 'Error desconocido'}</Text>
        <TouchableOpacity
          style={styles.retryBtn}
          onPress={() => router.replace('/(app)/photo-shotlist')}
          activeOpacity={0.7}
        >
          <Text style={styles.retryBtnText}>Reintentar</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const items = shotlist.items;
  const capturedCount = Object.keys(capturedPhotos).length;
  const totalCount = items.length;
  const firstUncaptured = items.find((item) => capturedPhotos[item.slug] == null);

  function handleCapture(item: ShotlistItem) {
    setActiveShotlistItemSlug(item.slug);
    setActiveItemDescription(item.description);
    router.push('/(app)/photo-capture');
  }

  async function handleFinish() {
    const slugs = Object.keys(capturedPhotos);
    if (slugs.length === 0 || !vehicleID) {
      clearSession();
      router.replace('/(app)/menu');
      return;
    }
    router.replace('/(app)/session-upload' as never);
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Dark vehicle card */}
      <View style={styles.vehicleCard}>
        <View style={styles.vehicleCardLeft}>
          <Text style={styles.vehicleTitle}>Lista de tomas</Text>
          <Text style={styles.vehicleVin}>{vehicleID ?? '—'}</Text>
        </View>
        <ProgressRing total={totalCount} done={capturedCount} size={48} color={Colors.accent} />
      </View>

      {/* Section header */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Tomas</Text>
        <Text style={styles.sectionCounter}>{capturedCount} / {totalCount} completadas</Text>
      </View>

      {/* Shot list */}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => {
          const done = capturedPhotos[item.slug] != null;
          const isActive = !done && item.slug === firstUncaptured?.slug;
          return (
            <TouchableOpacity
              style={[styles.row, done && styles.rowDone, isActive && styles.rowActive]}
              onPress={() => handleCapture(item)}
              activeOpacity={0.7}
            >
              <View style={[
                styles.numCircle,
                done && styles.numCircleDone,
                isActive && styles.numCircleActive,
              ]}>
                {done
                  ? <Text style={styles.numCheck}>✓</Text>
                  : isActive
                    ? <Text style={styles.numPlay}>▶</Text>
                    : <Text style={[styles.numText, isActive && styles.numTextActive]}>{index + 1}</Text>
                }
              </View>
              <View style={styles.rowContent}>
                <Text style={[styles.rowLabel, isActive && styles.rowLabelActive, done && styles.rowLabelDone]}>
                  {item.name}
                </Text>
                {done ? (
                  <Text style={styles.rowMeta}>
                    {new Date(capturedPhotos[item.slug]!.capturedAt).toLocaleTimeString('es', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                ) : item.description ? (
                  <Text style={styles.rowMeta}>{item.description}</Text>
                ) : null}
              </View>
            </TouchableOpacity>
          );
        }}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListFooterComponent={
          <View style={styles.footer}>
            {firstUncaptured && (
              <TouchableOpacity
                style={styles.continueBtn}
                onPress={() => handleCapture(firstUncaptured)}
                activeOpacity={0.8}
              >
                <Text style={styles.continueBtnText}>Continuar fotografiando</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.finishBtn}
              onPress={handleFinish}
              activeOpacity={0.8}
            >
              <Text style={styles.finishBtnText}>
                {capturedCount === totalCount ? '¡Completado! Subir fotos' : 'Finalizar sesión'}
              </Text>
            </TouchableOpacity>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  centered: { justifyContent: 'center', alignItems: 'center', gap: Spacing.base },

  vehicleCard: {
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.base,
  },
  vehicleCardLeft: { flex: 1 },
  vehicleTitle: { fontFamily: FontFamily.sansExtraBold, fontSize: 16, color: Colors.white },
  vehicleVin: { ...TextStyle.monoSmall, color: 'rgba(255,255,255,0.45)', marginTop: 2 },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  sectionTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  sectionCounter: { ...TextStyle.monoSmall, color: Colors.textSecondary },

  list: { paddingBottom: Spacing['5xl'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    gap: Spacing.base,
    backgroundColor: Colors.surface,
  },
  rowDone: { backgroundColor: Colors.canvas },
  rowActive: { backgroundColor: 'rgba(14,165,233,0.03)' },

  numCircle: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: Colors.border,
    justifyContent: 'center', alignItems: 'center',
    flexShrink: 0,
  },
  numCircleDone: { backgroundColor: Colors.success },
  numCircleActive: { backgroundColor: Colors.accent },
  numCheck: { color: Colors.white, fontSize: 14, fontWeight: '700' },
  numPlay: { color: Colors.white, fontSize: 11 },
  numText: { ...TextStyle.monoSmall, color: Colors.textSecondary, fontWeight: '600' },
  numTextActive: { color: Colors.white },

  rowContent: { flex: 1 },
  rowLabel: { ...TextStyle.cardTitle, color: Colors.textPrimary },
  rowLabelActive: { color: Colors.accent },
  rowLabelDone: { color: Colors.textSecondary },
  rowMeta: { ...TextStyle.monoSmall, color: Colors.textMuted, marginTop: 2 },

  footer: { padding: Spacing.xl, gap: Spacing.sm },
  continueBtn: {
    backgroundColor: Colors.accent,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.accent,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  continueBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },
  finishBtn: {
    backgroundColor: Colors.canvas,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: Colors.border,
    paddingVertical: Spacing.base,
    alignItems: 'center',
  },
  finishBtnText: { ...TextStyle.cta, color: Colors.textSecondary },

  loadingText: { ...TextStyle.body, color: Colors.textSecondary, marginTop: Spacing.sm },
  errorTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  errorDetail: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center', paddingHorizontal: Spacing.xl },
  retryBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.md,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, marginTop: Spacing.base,
  },
  retryBtnText: { ...TextStyle.cta, color: Colors.white },
});
