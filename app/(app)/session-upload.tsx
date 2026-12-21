import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/index';
import { uploadVehicleImage } from '@features/shotlist/services/vehicleImageUploadService';
import { Colors, TextStyle, Spacing, Radius, FontFamily, ProgressRing, StatusBanner, ZIndex } from '@shared/ui';

type FileStatus = 'pending' | 'uploading' | 'done' | 'error';

interface FileRow {
  slug: string;
  status: FileStatus;
}

export default function SessionUploadScreen() {
  const vehicleID = useCaptureSessionStore((s) => s.vehicleID);
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const approvalStatus = useCaptureSessionStore((s) => s.approvalStatus);
  const clearSession = useCaptureSessionStore((s) => s.clearSession);

  const slugsToUpload = Object.keys(capturedPhotos).filter(
    (slug) => !approvalStatus[slug] || approvalStatus[slug] === 'approved',
  );
  const totalToUpload = slugsToUpload.length;

  const [fileRows, setFileRows] = useState<FileRow[]>(
    slugsToUpload.map((slug) => ({ slug, status: 'pending' })),
  );
  const [uploadedCount, setUploadedCount] = useState(0);
  const [done, setDone] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{ variant: 'warning' | 'danger'; message: string } | null>(null);
  const ranRef = useRef(false);

  const runUpload = useCallback(async (slugs: string[], currentRows: FileRow[]) => {
    if (!vehicleID || slugs.length === 0) {
      clearSession();
      router.replace('/(app)/menu');
      return;
    }

    setErrorBanner(null);
    let successCount = 0;
    let failCount = 0;
    const updatedRows = [...currentRows];

    for (let i = 0; i < slugs.length; i++) {
      const slug = slugs[i]!;
      setFileRows((rows) =>
        rows.map((r) => (r.slug === slug ? { ...r, status: 'uploading' } : r)),
      );
      try {
        await uploadVehicleImage(vehicleID, slug, capturedPhotos[slug]!.uri);
        setFileRows((rows) =>
          rows.map((r) => (r.slug === slug ? { ...r, status: 'done' } : r)),
        );
        const idx = updatedRows.findIndex((r) => r.slug === slug);
        if (idx !== -1) updatedRows[idx] = { slug, status: 'done' };
        successCount += 1;
      } catch {
        setFileRows((rows) =>
          rows.map((r) => (r.slug === slug ? { ...r, status: 'error' } : r)),
        );
        const idx = updatedRows.findIndex((r) => r.slug === slug);
        if (idx !== -1) updatedRows[idx] = { slug, status: 'error' };
        failCount += 1;
      }
      setUploadedCount((c) => c + 1);
    }

    if (failCount === 0) {
      setDone(true);
      setTimeout(() => {
        router.replace('/(app)/session-summary' as never);
      }, 500);
    } else if (failCount === slugs.length) {
      setErrorBanner({
        variant: 'danger',
        message: 'No se pudieron subir las fotos. Verifica tu conexión e intenta de nuevo.',
      });
    } else {
      setErrorBanner({
        variant: 'warning',
        message: `${failCount} de ${slugs.length} fotos no pudieron subirse.`,
      });
    }
  }, [vehicleID, capturedPhotos, clearSession]);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    const initialRows = slugsToUpload.map((slug) => ({ slug, status: 'pending' as FileStatus }));
    runUpload(slugsToUpload, initialRows);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleRetry() {
    const failedSlugs = fileRows.filter((r) => r.status === 'error').map((r) => r.slug);
    setUploadedCount((c) => c - failedSlugs.length); // reset counter for retried items
    setFileRows((rows) =>
      rows.map((r) => (r.status === 'error' ? { ...r, status: 'pending' } : r)),
    );
    runUpload(failedSlugs, fileRows);
  }

  const pct = totalToUpload === 0 ? 100 : Math.round((uploadedCount / totalToUpload) * 100);
  const visibleRows = fileRows.slice(0, 4);

  const statusIcon = (status: FileStatus) => {
    if (status === 'done') return '✓';
    if (status === 'uploading') return '⟳';
    if (status === 'error') return '✕';
    return '—';
  };

  const statusColor = (status: FileStatus) => {
    if (status === 'done') return Colors.success;
    if (status === 'uploading') return Colors.accent;
    if (status === 'error') return Colors.danger;
    return Colors.textMuted;
  };

  const isUploading = fileRows.some((r) => r.status === 'uploading');
  const hasErrors = fileRows.some((r) => r.status === 'error');

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Error / warning banner */}
        {errorBanner != null && (
          <View style={styles.bannerWrap}>
            <StatusBanner
              variant={errorBanner.variant}
              message={errorBanner.message}
              onDismiss={() => setErrorBanner(null)}
            />
          </View>
        )}

        {/* Progress ring */}
        <View style={styles.ringWrap}>
          <ProgressRing
            total={totalToUpload}
            done={uploadedCount}
            size={120}
            color={hasErrors ? Colors.danger : Colors.accent}
          />
          <Text style={[styles.pct, hasErrors && { color: Colors.danger }]}>{pct}%</Text>
        </View>

        {/* Title */}
        <Text style={styles.title}>
          {done ? 'Subida completada' : isUploading ? 'Subiendo al catálogo' : hasErrors ? 'Subida incompleta' : 'Preparando...'}
        </Text>
        <Text style={styles.sub}>
          {totalToUpload} fotos · no cerrar la app
        </Text>

        {/* File list */}
        <View style={styles.fileList}>
          {visibleRows.map((row) => (
            <View key={row.slug} style={styles.fileRow}>
              <View style={styles.fileInfo}>
                <Text style={styles.fileName}>{row.slug}.jpg</Text>
                <Text style={styles.fileSize}>8.4 MB</Text>
              </View>
              {row.status === 'uploading' ? (
                <ActivityIndicator size="small" color={Colors.accent} />
              ) : (
                <Text style={[styles.fileIcon, { color: statusColor(row.status) }]}>
                  {statusIcon(row.status)}
                </Text>
              )}
            </View>
          ))}
        </View>

        {/* Retry button — only shown when there are errors and not currently uploading */}
        {hasErrors && !isUploading && (
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={handleRetry}
            activeOpacity={0.8}
          >
            <Text style={styles.retryBtnText}>Reintentar fotos fallidas</Text>
          </TouchableOpacity>
        )}

        {/* Go to summary despite errors */}
        {hasErrors && !isUploading && (
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => router.replace('/(app)/session-summary' as never)}
            activeOpacity={0.7}
          >
            <Text style={styles.skipBtnText}>Ir al resumen sin reintentar</Text>
          </TouchableOpacity>
        )}

        {/* Cancel — only shown while uploading */}
        {!hasErrors && !done && (
          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => { clearSession(); router.replace('/(app)/menu'); }}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelBtnText}>Cancelar subida</Text>
          </TouchableOpacity>
        )}

      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing['2xl'],
    gap: Spacing.base,
  },

  bannerWrap: {
    width: '100%',
    marginBottom: Spacing.sm,
  },

  ringWrap: { position: 'relative', alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.base },
  pct: {
    position: 'absolute',
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 20,
    color: Colors.accent,
  },

  title: { fontFamily: FontFamily.sansExtraBold, fontSize: 20, color: Colors.textPrimary, textAlign: 'center' },
  sub: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center' },

  fileList: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    marginTop: Spacing.base,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  fileInfo: { flex: 1 },
  fileName: { ...TextStyle.monoSmall, color: Colors.textPrimary },
  fileSize: { ...TextStyle.caption, color: Colors.textMuted, marginTop: 2 },
  fileIcon: { fontSize: 16, fontWeight: '700', marginLeft: Spacing.sm },

  retryBtn: {
    marginTop: Spacing.base,
    backgroundColor: Colors.danger,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    paddingHorizontal: Spacing['2xl'],
    alignItems: 'center',
    width: '100%',
  },
  retryBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },

  skipBtn: { marginTop: Spacing.xs, paddingVertical: Spacing.sm },
  skipBtnText: { ...TextStyle.body, color: Colors.textSecondary },

  cancelBtn: { marginTop: Spacing.xl, paddingVertical: Spacing.sm },
  cancelBtnText: { ...TextStyle.body, color: Colors.textSecondary },
});
