import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/index';
import { uploadVehicleImage } from '@features/shotlist/services/vehicleImageUploadService';
import { Colors, TextStyle, Spacing, Radius, FontFamily, ProgressRing } from '@shared/ui';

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
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    async function runUpload() {
      if (!vehicleID || slugsToUpload.length === 0) {
        clearSession();
        router.replace('/(app)/menu');
        return;
      }

      for (let i = 0; i < slugsToUpload.length; i++) {
        const slug = slugsToUpload[i]!;
        setFileRows((rows) =>
          rows.map((r) => (r.slug === slug ? { ...r, status: 'uploading' } : r)),
        );
        try {
          await uploadVehicleImage(vehicleID, slug, capturedPhotos[slug]!.uri);
          setFileRows((rows) =>
            rows.map((r) => (r.slug === slug ? { ...r, status: 'done' } : r)),
          );
        } catch {
          setFileRows((rows) =>
            rows.map((r) => (r.slug === slug ? { ...r, status: 'error' } : r)),
          );
        }
        setUploadedCount(i + 1);
      }

      setDone(true);
      setTimeout(() => {
        router.replace('/(app)/session-summary' as never);
      }, 500);
    }

    runUpload();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>

        {/* Progress ring */}
        <View style={styles.ringWrap}>
          <ProgressRing
            total={totalToUpload}
            done={uploadedCount}
            size={120}
            color={Colors.accent}
          />
          <Text style={styles.pct}>{pct}%</Text>
        </View>

        {/* Title */}
        <Text style={styles.title}>Subiendo al catálogo</Text>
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

        {/* Cancel */}
        <TouchableOpacity
          style={styles.cancelBtn}
          onPress={() => { clearSession(); router.replace('/(app)/menu'); }}
          activeOpacity={0.7}
        >
          <Text style={styles.cancelBtnText}>Cancelar subida</Text>
        </TouchableOpacity>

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

  cancelBtn: { marginTop: Spacing.xl, paddingVertical: Spacing.sm },
  cancelBtnText: { ...TextStyle.body, color: Colors.textSecondary },
});
