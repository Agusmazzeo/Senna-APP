import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/index';
import { uploadVehicleImage } from '@features/shotlist/services/vehicleImageUploadService';
import { Colors, TextStyle, Spacing, Radius, FontFamily, ProgressRing } from '@shared/ui';

type FileStatus = 'pending' | 'uploading' | 'done' | 'error';
interface FileRow { slug: string; status: FileStatus; }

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
  const ranRef = useRef(false);

  // ── Animations ────────────────────────────────────────────────────────────
  const progressAnim = useRef(new Animated.Value(0)).current;
  const checkmarkAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const target = totalToUpload === 0 ? 1 : uploadedCount / totalToUpload;
    Animated.timing(progressAnim, {
      toValue: target,
      duration: 350,
      useNativeDriver: false,
    }).start();
  }, [uploadedCount, totalToUpload, progressAnim]);

  useEffect(() => {
    if (done) {
      Animated.spring(checkmarkAnim, {
        toValue: 1,
        useNativeDriver: true,
        tension: 60,
        friction: 7,
      }).start();
    }
  }, [done, checkmarkAnim]);

  const progressWidth = progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  // ── Upload logic ──────────────────────────────────────────────────────────
  const runUpload = useCallback(async (slugs: string[], currentRows: FileRow[]) => {
    if (!vehicleID || slugs.length === 0) {
      clearSession();
      router.replace('/(app)/menu');
      return;
    }

    let failCount = 0;
    const updatedRows = [...currentRows];

    for (let i = 0; i < slugs.length; i++) {
      const slug = slugs[i]!;
      setFileRows((rows) => rows.map((r) => (r.slug === slug ? { ...r, status: 'uploading' } : r)));
      try {
        await uploadVehicleImage(
          vehicleID, slug,
          capturedPhotos[slug]!.uri,
          capturedPhotos[slug]!.shotlistItemID,
        );
        setFileRows((rows) => rows.map((r) => (r.slug === slug ? { ...r, status: 'done' } : r)));
        const idx = updatedRows.findIndex((r) => r.slug === slug);
        if (idx !== -1) updatedRows[idx] = { slug, status: 'done' };
      } catch (err) {
        console.error(`[Upload] FAILED slug=${slug}`, err);
        setFileRows((rows) => rows.map((r) => (r.slug === slug ? { ...r, status: 'error' } : r)));
        const idx = updatedRows.findIndex((r) => r.slug === slug);
        if (idx !== -1) updatedRows[idx] = { slug, status: 'error' };
        failCount += 1;
      }
      setUploadedCount((c) => c + 1);
    }

    if (failCount === 0) {
      setDone(true);
      setTimeout(() => { router.replace('/(app)/session-summary' as never); }, 1400);
    }
    // partial / full failure: handled below via derived state
  }, [vehicleID, capturedPhotos, clearSession]);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    const initialRows = slugsToUpload.map((slug) => ({ slug, status: 'pending' as FileStatus }));
    runUpload(slugsToUpload, initialRows);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function handleRetry() {
    const failedSlugs = fileRows.filter((r) => r.status === 'error').map((r) => r.slug);
    setUploadedCount((c) => c - failedSlugs.length);
    const resetRows = fileRows.map((r) => (r.status === 'error' ? { ...r, status: 'pending' as FileStatus } : r));
    setFileRows(resetRows);
    runUpload(failedSlugs, resetRows);
  }

  const isUploading = fileRows.some((r) => r.status === 'uploading');
  const hasErrors = fileRows.some((r) => r.status === 'error');
  const successCount = fileRows.filter((r) => r.status === 'done').length;
  const failCount = fileRows.filter((r) => r.status === 'error').length;

  // ── Success ───────────────────────────────────────────────────────────────
  if (done) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.resultContainer}>
          <Animated.View style={[styles.checkCircle, { transform: [{ scale: checkmarkAnim }] }]}>
            <Text style={styles.checkMark}>✓</Text>
          </Animated.View>
          <Text style={styles.resultTitle}>¡Listo!</Text>
          <Text style={styles.resultSub}>
            {totalToUpload} foto{totalToUpload !== 1 ? 's' : ''} subida{totalToUpload !== 1 ? 's' : ''} al catálogo
          </Text>
          <View style={styles.successStatCard}>
            <Text style={styles.successStatNum}>{totalToUpload}</Text>
            <Text style={styles.successStatLabel}>SUBIDAS</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ── Error / partial failure ───────────────────────────────────────────────
  if (hasErrors && !isUploading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.resultContainer}>
          <View style={styles.warnCircle}>
            <Text style={styles.warnIcon}>!</Text>
          </View>
          <Text style={styles.resultTitle}>Subida incompleta</Text>
          <Text style={styles.resultSub}>
            {failCount} foto{failCount !== 1 ? 's' : ''} no pudi{failCount !== 1 ? 'eron' : 'o'} subirse
          </Text>

          {/* Stats chips — fixed layout prevents overlap */}
          <View style={styles.statsRow}>
            <View style={[styles.statChip, styles.statChipSuccess]}>
              <Text style={[styles.statChipNum, { color: Colors.success }]}>{successCount}</Text>
              <Text style={styles.statChipLabel}>subidas</Text>
            </View>
            <View style={[styles.statChip, styles.statChipError]}>
              <Text style={[styles.statChipNum, { color: Colors.danger }]}>{failCount}</Text>
              <Text style={styles.statChipLabel}>fallidas</Text>
            </View>
          </View>

          {/* Failed files */}
          <View style={styles.errFileList}>
            {fileRows.filter((r) => r.status === 'error').map((row) => (
              <View key={row.slug} style={styles.errFileRow}>
                <Text style={styles.errFileName}>{row.slug}.jpg</Text>
                <Text style={[styles.errFileIcon, { color: Colors.danger }]}>✕</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={styles.retryBtn} onPress={handleRetry} activeOpacity={0.8}>
            <Text style={styles.retryBtnText}>Reintentar fotos fallidas</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={() => router.replace('/(app)/session-summary' as never)}
            activeOpacity={0.7}
          >
            <Text style={styles.skipBtnText}>Continuar sin reintentar</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Uploading ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safeDark}>
      {/* Hero: ring + labels */}
      <View style={styles.darkHero}>
        <ProgressRing
          total={totalToUpload}
          done={uploadedCount}
          size={148}
          color={Colors.accent}
        />
        <Text style={styles.heroCountLabel}>{uploadedCount} de {totalToUpload}</Text>
        <Text style={styles.heroTitle}>Subiendo al catálogo</Text>
        <Text style={styles.heroSub}>No cerrar la aplicación</Text>

        {/* Animated progress bar */}
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
        </View>
      </View>

      {/* File list */}
      <View style={styles.ulFileCard}>
        {fileRows.slice(0, 5).map((row) => (
          <View
            key={row.slug}
            style={[styles.ulFileRow, row.status === 'uploading' && styles.ulFileRowActive]}
          >
            <Text style={[
              styles.ulFileName,
              row.status === 'uploading' && styles.ulFileNameActive,
              row.status === 'done' && styles.ulFileNameDone,
            ]}>
              {row.slug}.jpg
            </Text>
            {row.status === 'uploading' ? (
              <ActivityIndicator size="small" color={Colors.accent} />
            ) : row.status === 'done' ? (
              <Text style={[styles.ulFileIcon, { color: Colors.success }]}>✓</Text>
            ) : row.status === 'error' ? (
              <Text style={[styles.ulFileIcon, { color: Colors.danger }]}>✕</Text>
            ) : (
              <Text style={[styles.ulFileIcon, { color: 'rgba(255,255,255,0.20)' }]}>—</Text>
            )}
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={styles.cancelBtn}
        onPress={() => { clearSession(); router.replace('/(app)/menu'); }}
        activeOpacity={0.7}
      >
        <Text style={styles.cancelBtnText}>Cancelar subida</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.canvas },
  safeDark: { flex: 1, backgroundColor: '#0F172A' },

  // ── Uploading: dark hero ──
  darkHero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing['2xl'],
    gap: Spacing.sm,
  },
  heroCountLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 14,
    color: 'rgba(255,255,255,0.45)',
    marginTop: Spacing.base,
  },
  heroTitle: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 22,
    color: Colors.white,
    textAlign: 'center',
    marginTop: Spacing.xs,
  },
  heroSub: {
    fontFamily: FontFamily.mono,
    fontSize: 12,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: Spacing.lg,
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.accent,
    borderRadius: 2,
  },

  // ── Uploading: file list ──
  ulFileCard: {
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.sm,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
    overflow: 'hidden',
  },
  ulFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.04)',
  },
  ulFileRowActive: {
    backgroundColor: 'rgba(14,165,233,0.09)',
    borderLeftWidth: 3,
    borderLeftColor: Colors.accent,
    paddingLeft: Spacing.base - 3,
  },
  ulFileName: {
    flex: 1,
    fontFamily: FontFamily.mono,
    fontSize: 12,
    color: 'rgba(255,255,255,0.30)',
  },
  ulFileNameActive: { color: Colors.accent },
  ulFileNameDone: { color: 'rgba(255,255,255,0.50)' },
  ulFileIcon: { fontSize: 13, fontWeight: '700', marginLeft: Spacing.sm },

  cancelBtn: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  cancelBtnText: {
    fontFamily: FontFamily.sansMedium,
    fontSize: 13,
    color: 'rgba(255,255,255,0.28)',
  },

  // ── Success / Error shared ──
  resultContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing['2xl'],
    gap: Spacing.lg,
  },
  resultTitle: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 28,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  resultSub: {
    ...TextStyle.body,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: -Spacing.sm,
  },

  // Success
  checkCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Colors.success,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 10,
  },
  checkMark: {
    color: Colors.white,
    fontSize: 38,
    fontFamily: FontFamily.sansExtraBold,
  },
  successStatCard: {
    marginTop: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: Spacing.xl,
    paddingHorizontal: Spacing['5xl'],
    alignItems: 'center',
    gap: Spacing.xs,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  successStatNum: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 48,
    color: Colors.success,
    lineHeight: 56,
  },
  successStatLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    color: Colors.textMuted,
    letterSpacing: 1.5,
  },

  // Error icon
  warnCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(244,63,94,0.10)',
    borderWidth: 2,
    borderColor: 'rgba(244,63,94,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnIcon: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 36,
    color: Colors.danger,
  },

  // Error stats — side-by-side chips (prevents number overlap)
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.base,
    width: '100%',
  },
  statChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.base,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 4,
  },
  statChipSuccess: {
    backgroundColor: 'rgba(16,185,129,0.08)',
    borderColor: 'rgba(16,185,129,0.22)',
  },
  statChipError: {
    backgroundColor: 'rgba(244,63,94,0.08)',
    borderColor: 'rgba(244,63,94,0.22)',
  },
  statChipNum: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 32,
    lineHeight: 38,
  },
  statChipLabel: {
    fontFamily: FontFamily.mono,
    fontSize: 10,
    color: Colors.textMuted,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },

  // Error file list
  errFileList: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  errFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: Spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  errFileName: { fontFamily: FontFamily.mono, fontSize: 12, color: Colors.textSecondary, flex: 1 },
  errFileIcon: { fontSize: 13, fontWeight: '700', marginLeft: Spacing.sm },

  retryBtn: {
    width: '100%',
    backgroundColor: Colors.danger,
    borderRadius: Radius.lg,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    shadowColor: Colors.danger,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  retryBtnText: { fontFamily: FontFamily.sansBold, fontSize: 15, color: Colors.white },

  skipBtn: { paddingVertical: Spacing.sm },
  skipBtnText: { ...TextStyle.body, color: Colors.textSecondary },
});
