import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
} from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';
import { router, useLocalSearchParams } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import { useRecordingStore } from '@store/index';

export function VideoPreviewScreen() {
  const { videoPath, mode } = useLocalSearchParams<{
    videoPath: string;
    mode: 'preview' | 'review';
  }>();

  const savedRecordings = useRecordingStore((s) => s.savedRecordings);
  const setSavedRecordings = useRecordingStore((s) => s.setSavedRecordings);
  const deleteRecording = useRecordingStore((s) => s.deleteRecording);

  const player = useVideoPlayer(
    videoPath != null ? { uri: videoPath } : null,
    (p) => {
      p.loop = true;
      p.play();
    },
  );

  const handleDone = useCallback(() => {
    router.replace('/(app)/review');
  }, []);

  const handleDelete = useCallback(async () => {
    if (videoPath == null) return;
    try {
      await FileSystem.deleteAsync(videoPath, { idempotent: true });
    } catch {
      // File already gone — proceed
    }
    const match = savedRecordings.find((r) => r.videoPath === videoPath || `file://${r.videoPath}` === videoPath);
    if (match != null) deleteRecording(match.id);
    if (mode === 'review') {
      router.back();
    } else {
      router.replace('/(app)/record' as never);
    }
  }, [videoPath, mode, savedRecordings, deleteRecording]);

  if (videoPath == null) {
    return (
      <View style={styles.error}>
        <Text style={styles.errorText}>No video to display.</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>‹ Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
      />

      {/* Top close button */}
      <SafeAreaView style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Text style={styles.iconBtnText}>✕</Text>
        </TouchableOpacity>
      </SafeAreaView>

      {/* Bottom action buttons */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          onPress={handleDelete}
          style={[styles.actionBtn, styles.actionBtnDanger]}
        >
          <Text style={styles.actionBtnIcon}>🗑</Text>
        </TouchableOpacity>

        {mode === 'preview' && (
          <TouchableOpacity
            onPress={handleDone}
            style={[styles.actionBtn, styles.actionBtnPrimary]}
          >
            <Text style={styles.actionBtnIconDark}>✓</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const BTN = 64;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  error: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  errorText: { color: '#555', fontSize: 14 },
  backBtn: { padding: 12 },
  backBtnText: { color: '#fff', fontSize: 16 },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
    zIndex: 30,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  bottomBar: {
    position: 'absolute',
    bottom: 48,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 48,
    alignItems: 'center',
  },
  actionBtn: {
    width: BTN,
    height: BTN,
    borderRadius: BTN / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDanger: {
    borderWidth: 2,
    borderColor: '#FF3B30',
    backgroundColor: 'rgba(255,59,48,0.1)',
  },
  actionBtnPrimary: {
    backgroundColor: '#FFFFFF',
  },
  actionBtnIcon: { fontSize: 20 },
  actionBtnIconDark: { fontSize: 22, fontWeight: '800', color: '#000' },
});
