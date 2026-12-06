import React, { useRef, useState, useCallback } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { Camera } from 'react-native-vision-camera';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useHorizonLevel } from '@features/camera/hooks/useHorizonLevel';
import { useCameraStore, useCaptureSessionStore } from '@store/index';
import { VehicleOverlay } from '@features/vehicle-guides/components/VehicleOverlay';
import { VEHICLE_GUIDES } from '@features/vehicle-guides/data/angles';
import { router } from 'expo-router';

export function PhotoCaptureScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);
  const flashMode = useCameraStore((s) => s.flashMode);
  const { pitch } = useHorizonLevel();

  const slug = useCaptureSessionStore((s) => s.activeShotlistItemSlug);
  const setCapturedPhoto = useCaptureSessionStore((s) => s.setCapturedPhoto);

  const [taking, setTaking] = useState(false);

  const guide = slug != null ? (VEHICLE_GUIDES[slug] ?? null) : null;

  const handleShutter = useCallback(async () => {
    if (cameraRef.current == null || slug == null || taking) return;
    setTaking(true);
    try {
      const photo = await cameraRef.current.takePhoto({
        flash: flashMode,
      });
      setCapturedPhoto(slug, photo.path);
      router.back();
    } catch (err) {
      console.error('[PhotoCapture] takePhoto failed:', err);
      setTaking(false);
    }
  }, [slug, flashMode, taking, setCapturedPhoto]);

  if (slug == null) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.error}>No se seleccionó un ángulo</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (device == null) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.error}>No camera device found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        {...(format != null && { format })}
        isActive={true}
        photo={true}
        torch={flashMode === 'on' ? 'on' : 'off'}
        enableZoomGesture={false}
      />

      {guide != null && <VehicleOverlay guide={guide} pitch={pitch} />}

      <View style={styles.hud}>
        <Text style={styles.hudText}>{guide?.label ?? slug}</Text>
      </View>

      <View style={styles.shutterContainer}>
        <TouchableOpacity
          style={[styles.shutterBtn, taking && styles.shutterBtnDisabled]}
          onPress={handleShutter}
          disabled={taking}
          activeOpacity={0.6}
        >
          <View style={styles.shutterInner} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered: { justifyContent: 'center', alignItems: 'center' },
  error: { color: '#fff', textAlign: 'center', fontSize: 16, marginBottom: 16 },
  backBtn: {
    backgroundColor: '#333', borderRadius: 8,
    paddingVertical: 10, paddingHorizontal: 24,
  },
  backBtnText: { color: '#fff', fontSize: 16 },
  hud: {
    position: 'absolute', bottom: 120, left: 0, right: 0,
    alignItems: 'center',
  },
  hudText: {
    color: '#fff', fontSize: 16, fontWeight: '600',
    backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 16, paddingVertical: 6,
    borderRadius: 12, overflow: 'hidden',
  },
  shutterContainer: {
    position: 'absolute', bottom: 40, left: 0, right: 0,
    alignItems: 'center',
  },
  shutterBtn: {
    width: 72, height: 72, borderRadius: 36,
    borderWidth: 4, borderColor: '#fff',
    justifyContent: 'center', alignItems: 'center',
  },
  shutterBtnDisabled: { opacity: 0.4 },
  shutterInner: {
    width: 58, height: 58, borderRadius: 29,
    backgroundColor: '#fff',
  },
});
