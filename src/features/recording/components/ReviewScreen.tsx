import React, { useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import * as FileSystem from 'expo-file-system';
import { useRecordingStore } from '@store/index';
import type { SavedRecording } from '@features/recording';

export function ReviewScreen() {
  const savedRecordings = useRecordingStore((s) => s.savedRecordings);
  const deleteRecording = useRecordingStore((s) => s.deleteRecording);

  const handleDelete = useCallback((item: SavedRecording) => {
    Alert.alert('Delete recording?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const uri = item.videoPath.startsWith('file://')
              ? item.videoPath
              : `file://${item.videoPath}`;
            await FileSystem.deleteAsync(uri, { idempotent: true });
          } catch {}
          deleteRecording(item.id);
        },
      },
    ]);
  }, [deleteRecording]);

  function formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = Math.round(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  function renderItem({ item }: { item: SavedRecording }) {
    const handlePlay = () => {
      const videoUri = item.videoPath.startsWith('file://')
        ? item.videoPath
        : `file://${item.videoPath}`;
      router.push({
        pathname: '/(app)/preview',
        params: { videoPath: videoUri, mode: 'review' },
      });
    };

    return (
      <TouchableOpacity onPress={handlePlay} activeOpacity={0.7} style={styles.item}>
        <View style={styles.thumbnail}>
          <Text style={styles.thumbnailIcon}>▶</Text>
        </View>
        <View style={styles.itemInfo}>
          <Text style={styles.itemId} numberOfLines={1}>
            {item.id}
          </Text>
          <Text style={styles.itemMeta}>
            {new Date(item.createdAt).toLocaleString()} · {formatDuration(item.durationSeconds)}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => handleDelete(item)}
          style={styles.deleteBtn}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Text style={styles.deleteBtnText}>🗑</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Recordings</Text>
        <View style={styles.headerSpacer} />
      </View>

      {savedRecordings.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No recordings yet.</Text>
          <Text style={styles.emptySubtext}>
            Go back and record a vehicle walk-around.
          </Text>
        </View>
      ) : (
        <FlatList
          data={savedRecordings}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0a0a0a' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  back: { width: 60 },
  backText: { color: '#fff', fontSize: 16 },
  title: { flex: 1, color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  headerSpacer: { width: 60 },
  list: { padding: 16, gap: 12 },
  item: {
    flexDirection: 'row',
    backgroundColor: '#161616',
    borderRadius: 12,
    overflow: 'hidden',
  },
  thumbnail: {
    width: 80,
    height: 60,
    backgroundColor: '#222',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailIcon: { color: '#555', fontSize: 24 },
  itemInfo: { flex: 1, padding: 12, justifyContent: 'center', gap: 4 },
  itemId: { color: '#fff', fontSize: 13, fontWeight: '600' },
  itemMeta: { color: '#888', fontSize: 11 },
  deleteBtn: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnText: { fontSize: 18 },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 8 },
  emptyText: { color: '#555', fontSize: 18, fontWeight: '600' },
  emptySubtext: { color: '#333', fontSize: 14, textAlign: 'center', paddingHorizontal: 32 },
});
