import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList,
  ActivityIndicator, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useShotlist } from '@features/shotlist/hooks/useShotlist';
import { useCaptureSessionStore } from '@store/index';
import { uploadVehicleImage } from '@features/shotlist/services/vehicleImageUploadService';
import { Colors, TextStyle, Spacing, Radius, Shadow } from '@shared/ui';
import type { ShotlistItem } from '@features/shotlist/types';

export function PhotoShotlistScreen() {
  const { shotlist, loading, error } = useShotlist();
  const vehicleID = useCaptureSessionStore((s) => s.vehicleID);
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const setActiveShotlistItemSlug = useCaptureSessionStore((s) => s.setActiveShotlistItemSlug);
  const clearSession = useCaptureSessionStore((s) => s.clearSession);

  const [uploading, setUploading] = useState(false);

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

  function handleCapture(item: ShotlistItem) {
    setActiveShotlistItemSlug(item.slug);
    router.push('/(app)/photo-capture');
  }

  async function handleFinish() {
    const slugs = Object.keys(capturedPhotos);
    if (slugs.length === 0 || !vehicleID) {
      clearSession();
      router.replace('/(app)/menu');
      return;
    }

    setUploading(true);
    try {
      for (const slug of slugs) {
        await uploadVehicleImage(vehicleID, slug, capturedPhotos[slug].uri);
      }
    } catch (err) {
      console.error('[PhotoShotlist] Upload failed:', err);
    } finally {
      setUploading(false);
      clearSession();
      router.replace('/(app)/menu');
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => { clearSession(); router.replace('/(app)/menu'); }}>
          <Text style={styles.backText}>✕ Salir</Text>
        </TouchableOpacity>
        <Text style={styles.screenTitle}>Lista de Fotos</Text>
        <Text style={styles.counter}>{capturedCount}/{totalCount}</Text>
      </View>

      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => {
          const done = capturedPhotos[item.slug] != null;
          return (
            <View style={[styles.row, done && styles.rowDone]}>
              {item.avatar_cdn_url != null ? (
                <Image
                  source={{ uri: item.avatar_cdn_url }}
                  style={styles.avatar}
                  resizeMode="cover"
                />
              ) : (
                <View style={[styles.checkCircle, done && styles.checkCircleDone]}>
                  {done && <Text style={styles.checkMark}>✓</Text>}
                </View>
              )}
              <View style={styles.rowContent}>
                <Text style={[styles.rowLabel, done && styles.rowLabelDone]}>
                  {item.name}
                </Text>
                {item.description != null && (
                  <Text style={styles.rowInstructions}>{item.description}</Text>
                )}
              </View>
              <TouchableOpacity
                style={[styles.captureBtn, done && styles.captureBtnDone]}
                onPress={() => handleCapture(item)}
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
          <TouchableOpacity
            style={[styles.finishBtn, uploading && styles.finishBtnUploading]}
            onPress={handleFinish}
            disabled={uploading}
            activeOpacity={0.8}
          >
            {uploading ? (
              <ActivityIndicator color={Colors.white} />
            ) : (
              <Text style={styles.finishBtnText}>
                {capturedCount === totalCount
                  ? '¡Listo! Volver al menú'
                  : 'Finalizar y volver al menú'}
              </Text>
            )}
          </TouchableOpacity>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  centered: { justifyContent: 'center', alignItems: 'center', gap: Spacing.base },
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
  avatar: { width: 40, height: 40, borderRadius: Radius.md },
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
  finishBtnUploading: { backgroundColor: Colors.textSecondary },
  finishBtnText: { ...TextStyle.ctaLarge, color: Colors.white },
  loadingText: { ...TextStyle.body, color: Colors.textSecondary, marginTop: Spacing.sm },
  errorTitle: { ...TextStyle.heading3, color: Colors.textPrimary },
  errorDetail: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center', paddingHorizontal: Spacing.xl },
  retryBtn: {
    backgroundColor: Colors.accent, borderRadius: Radius.md,
    paddingVertical: Spacing.sm, paddingHorizontal: Spacing.xl, marginTop: Spacing.base,
  },
  retryBtnText: { ...TextStyle.cta, color: Colors.white },
});
