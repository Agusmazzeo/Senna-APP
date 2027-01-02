import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors, FontFamily, Radius, Spacing, TextStyle } from '@shared/ui';
import { useVideoUploadActivity, type VideoUploadEntry } from '@store/videoUploadStore';

interface Props {
  entry: VideoUploadEntry;
  onCancel: () => void;
  onRetry: () => void;
  onDelete: () => void;
}

/** A video waiting to upload, uploading, or failed to. */
export function VideoUploadPanel({ entry, onCancel, onRetry, onDelete }: Props) {
  const percent = Math.round(useVideoUploadActivity((s) => s.progress) * 100);

  if (entry.state === 'failed') {
    return (
      <View style={styles.panel}>
        <Text style={styles.error} accessibilityLiveRegion="polite">{entry.errorMessage}</Text>
        <Action label="Reintentar" onPress={onRetry} primary />
        <Action label="Eliminar grabación" onPress={onDelete} />
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      {entry.state === 'queued' ? (
        <Text style={styles.title}>En cola</Text>
      ) : (
        <>
          <Text style={styles.title}>Subiendo video · {percent}%</Text>
          <View
            style={styles.track}
            accessible
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: 100, now: percent }}
          >
            <View style={[styles.fill, { width: `${percent}%` }]} />
          </View>
        </>
      )}
      <Text style={styles.subtitle}>Puedes seguir usando la app o bloquear el teléfono.</Text>
      <Action label="Cancelar" onPress={onCancel} />
    </View>
  );
}

function Action({ label, onPress, primary = false }: {
  label: string; onPress: () => void; primary?: boolean;
}) {
  return (
    <TouchableOpacity
      style={[styles.button, primary ? styles.primary : styles.secondary]}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
    >
      <Text style={[styles.buttonText, { color: primary ? Colors.white : Colors.textSecondary }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  panel: { padding: Spacing.base, gap: Spacing.sm },
  title: { ...TextStyle.heading3, color: Colors.textPrimary, textAlign: 'center' },
  subtitle: { ...TextStyle.body, color: Colors.textSecondary, textAlign: 'center' },
  error: { ...TextStyle.body, color: Colors.dangerText, textAlign: 'center' },
  track: {
    height: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.accentLight,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: Colors.accent },
  button: {
    minHeight: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: Colors.accent },
  secondary: { borderWidth: 1, borderColor: Colors.border },
  buttonText: { fontFamily: FontFamily.sansSemiBold, fontSize: 15 },
});
