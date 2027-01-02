import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Colors, TextStyle } from '@shared/ui';
import { useVideoUploadActivity, useVideoUploadEntry } from '@store/videoUploadStore';

/** One line for the vehicle list. Nothing when the vehicle has no pending upload. */
export function VideoUploadLabel({ vehicleId }: { vehicleId: string }) {
  const state = useVideoUploadEntry(vehicleId)?.state;
  const isActive = state === 'uploading' || state === 'confirming';
  // Only the active row re-renders as the upload advances
  const percent = useVideoUploadActivity((s) => (isActive ? Math.round(s.progress * 100) : 0));

  if (!state) return null;
  if (state === 'failed') return <Text style={[styles.label, styles.failed]}>Error al subir</Text>;
  return <Text style={styles.label}>{isActive ? `Subiendo ${percent}%` : 'En cola'}</Text>;
}

const styles = StyleSheet.create({
  label: { ...TextStyle.monoSmall, color: Colors.accent },
  failed: { color: Colors.dangerText },
});
