import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useRecordingStore } from '@store/recordingStore';
import { useVehicleVideoStore } from '@store/vehicleVideoStore';
import { uploadVehicleVideo, uploadErrorMessage } from '@features/recording/services/vehicleVideoUploadService';
import { Colors, FontFamily, Spacing } from '@shared/ui/tokens';

export default function VideoUploadScreen() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId: string }>();
  const ranRef = useRef(false);

  const latestVideoPath = useRecordingStore((s) => s.latestVideoPath);
  const savedRecordings = useRecordingStore((s) => s.savedRecordings);
  const setUploadStatus = useVehicleVideoStore((s) => s.setUploadStatus);
  const setUploadError = useVehicleVideoStore((s) => s.setUploadError);
  const uploadProgress = useVehicleVideoStore((s) => s.uploadProgress);
  const setUploadProgress = useVehicleVideoStore((s) => s.setUploadProgress);

  useEffect(() => {
    if (ranRef.current || !vehicleId) return;
    ranRef.current = true;

    const recording = savedRecordings.find(
      (r) => r.videoPath === latestVideoPath || `file://${r.videoPath}` === latestVideoPath,
    );

    if (!recording) {
      router.replace({ pathname: '/(app)/vehicle-detail', params: { id: vehicleId } });
      return;
    }

    setUploadProgress(0);
    setUploadStatus('uploading');
    uploadVehicleVideo(
      vehicleId,
      recording.videoPath,
      recording.sensorLog ?? null,
      recording.durationSeconds,
      setUploadProgress,
    )
      .then(() => { setUploadStatus('success'); })
      .catch((e: unknown) => {
        setUploadStatus('error');
        console.error('Upload video failed:', e);
        setUploadError(uploadErrorMessage(e));
      })
      .finally(() => {
        router.replace({ pathname: '/(app)/vehicle-detail', params: { id: vehicleId } });
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <ActivityIndicator size="large" color={Colors.accent} />
        <Text style={styles.title}>Subiendo video 360°</Text>
        <Text style={styles.sub}>{Math.round(uploadProgress * 100)}%</Text>
        <Text style={styles.sub}>No cerrar la aplicación</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.base,
    paddingHorizontal: Spacing['2xl'],
  },
  title: {
    fontFamily: FontFamily.sansExtraBold,
    fontSize: 22,
    color: Colors.white,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
  sub: {
    fontFamily: FontFamily.mono,
    fontSize: 12,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 0.3,
    textAlign: 'center',
  },
});
