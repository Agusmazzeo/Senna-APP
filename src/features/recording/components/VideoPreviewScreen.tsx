import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import Animated, { useSharedValue, useAnimatedStyle } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRecordingStore } from '@store/index';
import { FontFamily } from '@shared/ui/tokens';
import { uploadVehicleVideo } from '../services/vehicleVideoUploadService';
import { useVehicleVideoStore } from '@store/vehicleVideoStore';

const QUICK_JUMPS = [
  { label: 'Frente', fraction: 0 },
  { label: 'Lateral', fraction: 0.25 },
  { label: 'Trasera', fraction: 0.5 },
];

export function VideoPreviewScreen() {
  const { videoPath, mode } = useLocalSearchParams<{ videoPath: string; mode: 'preview' | 'review' }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const savedRecordings = useRecordingStore((s) => s.savedRecordings);
  const deleteRecording = useRecordingStore((s) => s.deleteRecording);
  const setStatus = useRecordingStore((s) => s.setStatus);
  const uploadStatus = useVehicleVideoStore((s) => s.uploadStatus);
  const setUploadStatus = useVehicleVideoStore((s) => s.setUploadStatus);
  const setUploadError = useVehicleVideoStore((s) => s.setUploadError);
  const resetUpload = useVehicleVideoStore((s) => s.reset);

  const matchedRecording = savedRecordings.find(
    (r) => r.videoPath === videoPath || `file://${r.videoPath}` === videoPath,
  );
  const vehicleId = matchedRecording?.vehicleId ?? null;

  const [duration, setDuration] = useState(0);
  const scrubFraction = useSharedValue(0); // 0-1

  const player = useVideoPlayer(
    videoPath != null ? { uri: videoPath } : null,
    (p) => { p.pause(); }, // start paused for scrubbing
  );

  // Track duration once known -- poll until available (player loads async)
  useEffect(() => {
    if (player == null) return;
    const id = setInterval(() => {
      const d = player.duration;
      if (d != null && d > 0) { setDuration(d); clearInterval(id); }
    }, 200);
    return () => clearInterval(id);
  }, [player]);

  // Throttle ref: ExoPlayer (Android) queues seeks asynchronously — firing one
  // per frame at 60fps means frames never complete before the next seek arrives,
  // so the video appears frozen until scrubbing stops. Throttle to ~8/sec so
  // the decoder has time to decode and display each frame.
  const lastSeekRef = useRef(0);

  const seekTo = useCallback((fraction: number) => {
    if (duration <= 0) return;
    scrubFraction.value = fraction;
    player.currentTime = fraction * duration;
  }, [duration, player, scrubFraction]);

  // Pan gesture drives scrubbing
  const trackWidth = width - 80; // 40px padding each side
  const panGesture = Gesture.Pan()
    .runOnJS(true)
    .minDistance(0) // activate immediately on first touch, no movement threshold
    .onUpdate((e) => {
      if (duration <= 0) return;
      const fraction = Math.max(0, Math.min(1, e.x / trackWidth));
      // Handle animates at full speed via SharedValue
      scrubFraction.value = fraction;
      // Video seek throttled to ~8/sec — enough to feel real-time, not so fast
      // that ExoPlayer falls behind and drops frames
      const now = Date.now();
      if (now - lastSeekRef.current >= 120) {
        lastSeekRef.current = now;
        player.currentTime = fraction * duration;
      }
    })
    .onEnd((e) => {
      // Always commit exact final position on release
      const fraction = Math.max(0, Math.min(1, e.x / trackWidth));
      seekTo(fraction);
    });

  const handleSave = useCallback(async () => {
    if (!vehicleId || !matchedRecording) {
      // No vehicle associated — fall back to review list
      router.replace('/(app)/review');
      return;
    }
    setUploadStatus('uploading');
    try {
      await uploadVehicleVideo(
        vehicleId,
        matchedRecording.videoPath,
        matchedRecording.sidecarPath,
        matchedRecording.durationSeconds,
      );
      resetUpload();
      router.replace({
        pathname: '/(app)/vehicle-detail',
        params: { id: vehicleId },
      });
    } catch (e: any) {
      setUploadError(e?.message ?? 'Upload failed');
      setUploadStatus('error');
    }
  }, [vehicleId, matchedRecording, setUploadStatus, setUploadError, resetUpload]);

  const handleRetake = useCallback(async () => {
    // Delete current recording and go back to record screen
    if (videoPath != null) {
      try { await FileSystem.deleteAsync(videoPath, { idempotent: true }); } catch {}
      const match = savedRecordings.find((r) => r.videoPath === videoPath || `file://${r.videoPath}` === videoPath);
      if (match != null) deleteRecording(match.id);
    }
    setStatus('idle');
    router.replace('/(app)/record' as never);
  }, [videoPath, savedRecordings, deleteRecording, setStatus]);

  const handleQuickJump = useCallback((fraction: number) => {
    seekTo(fraction);
  }, [seekTo]);

  // Scrubber handle position
  const handleStyle = useAnimatedStyle(() => ({
    left: scrubFraction.value * trackWidth - 18,
  }));

  if (videoPath == null) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>No video to display.</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.errorText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Video player fullscreen */}
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.topBtn}>
          <Text style={styles.topBtnText}>{'<'}</Text>
        </TouchableOpacity>
        <View style={styles.topCenter}>
          <Text style={styles.topTitle}>360 Completado (100%)</Text>
          <View style={styles.qualityBadge}>
            <Text style={styles.qualityText}>Calidad optima</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.topBtn}>
          <Text style={styles.topBtnText}>X</Text>
        </TouchableOpacity>
      </View>

      {/* Bottom dock */}
      <View style={[styles.bottomDock, { paddingBottom: insets.bottom + 16 }]}>
        {/* Quick-jump angle buttons */}
        <View style={styles.quickJumps}>
          {QUICK_JUMPS.map(({ label, fraction }) => (
            <TouchableOpacity
              key={label}
              style={styles.quickJumpBtn}
              onPress={() => handleQuickJump(fraction)}
            >
              <Text style={styles.quickJumpText}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Horizontal scrubber track */}
        <GestureDetector gesture={panGesture}>
          <View style={[styles.scrubTrack, { width: trackWidth }]}>
            <View style={styles.scrubLine} />
            <Animated.View style={[styles.scrubHandle, handleStyle]}>
              <Text style={styles.scrubHandleText}>{'<< 360 >>'}</Text>
            </Animated.View>
          </View>
        </GestureDetector>
        <Text style={styles.scrubCaption}>Desliza para girar el auto</Text>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity onPress={handleRetake} style={styles.secondaryBtn}>
            <Text style={styles.secondaryBtnText}>Repetir toma</Text>
          </TouchableOpacity>
          {mode === 'preview' && (
            uploadStatus === 'uploading' ? (
              <View style={[styles.primaryBtn, { opacity: 0.7 }]}>
                <Text style={styles.primaryBtnText}>Subiendo...</Text>
              </View>
            ) : uploadStatus === 'error' ? (
              <TouchableOpacity onPress={handleSave} style={[styles.primaryBtn, { backgroundColor: '#EF4444' }]}>
                <Text style={styles.primaryBtnText}>Error — Reintentar</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={handleSave} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Guardar y subir</Text>
              </TouchableOpacity>
            )
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  error: { flex: 1, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center', gap: 16 },
  errorText: { color: '#555', fontSize: 14 },

  topBar: {
    position: 'absolute', top: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(18,22,28,0.72)',
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
    zIndex: 30,
  },
  topBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  topBtnText: { color: '#FFF', fontSize: 20 },
  topCenter: { flex: 1, alignItems: 'center', gap: 4 },
  topTitle: { color: '#FFF', fontFamily: FontFamily.sansSemiBold, fontSize: 15 },
  qualityBadge: {
    backgroundColor: 'rgba(21,128,61,0.85)', borderWidth: 1, borderColor: '#22C55E',
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999,
  },
  qualityText: { color: '#FFF', fontFamily: FontFamily.monoMedium, fontSize: 10 },

  bottomDock: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(18,22,28,0.85)',
    borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)',
    paddingTop: 16, paddingHorizontal: 20,
    alignItems: 'center', gap: 14, zIndex: 30,
  },
  quickJumps: { flexDirection: 'row', gap: 12 },
  quickJumpBtn: {
    paddingHorizontal: 16, paddingVertical: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  quickJumpText: { color: '#FFF', fontFamily: FontFamily.sansSemiBold, fontSize: 13 },

  scrubTrack: { height: 44, justifyContent: 'center', position: 'relative' },
  scrubLine: { height: 2, backgroundColor: 'rgba(255,255,255,0.3)', borderRadius: 1 },
  scrubHandle: {
    position: 'absolute', top: 10,
    backgroundColor: '#22C55E', borderRadius: 4,
    paddingHorizontal: 8, paddingVertical: 4,
  },
  scrubHandleText: { color: '#FFF', fontFamily: FontFamily.monoMedium, fontSize: 10 },
  scrubCaption: { color: 'rgba(255,255,255,0.45)', fontFamily: FontFamily.sans, fontSize: 12 },

  actionRow: { flexDirection: 'row', gap: 16, width: '100%' },
  primaryBtn: {
    flex: 1, backgroundColor: '#22C55E', borderRadius: 12,
    paddingVertical: 14, alignItems: 'center',
  },
  primaryBtnText: { color: '#FFF', fontFamily: FontFamily.sansBold, fontSize: 15 },
  secondaryBtn: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12, paddingVertical: 14, alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
  },
  secondaryBtnText: { color: 'rgba(255,255,255,0.8)', fontFamily: FontFamily.sansMedium, fontSize: 15 },
});
