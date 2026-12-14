import React, { useEffect, useRef, useState, useCallback } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Linking } from 'react-native';
import { Camera, useCameraPermission } from 'react-native-vision-camera';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useHorizonLevel } from '@features/camera/hooks/useHorizonLevel';
import { useCameraStore, useCaptureSessionStore } from '@store/index';
import { Colors, FontFamily } from '@shared/ui';
import { router } from 'expo-router';
import { ShotGuideOverlay } from './ShotGuideOverlay';
import { ShotSuccessOverlay } from './ShotSuccessOverlay';
import { QualityAlertSheet } from './QualityAlertSheet';

export function PhotoCaptureScreen() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);
  const flashMode = useCameraStore((s) => s.flashMode);
  const { roll } = useHorizonLevel();

  const slug = useCaptureSessionStore((s) => s.activeShotlistItemSlug);
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const setCapturedPhoto = useCaptureSessionStore((s) => s.setCapturedPhoto);

  const [taking, setTaking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showQuality, setShowQuality] = useState(false);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission, requestPermission]);

  const capturedCount = Object.keys(capturedPhotos).length;

  const handleShutter = useCallback(async () => {
    if (cameraRef.current == null || slug == null || taking) return;
    setTaking(true);
    try {
      const photo = await cameraRef.current.takePhoto({ flash: flashMode });
      setCapturedPhoto(slug, photo.path);
      setShowSuccess(true);
    } catch (err) {
      console.error('[PhotoCapture] takePhoto failed:', err);
      setTaking(false);
    }
  }, [slug, flashMode, taking, setCapturedPhoto]);

  function handleSuccessDone() {
    setShowSuccess(false);
    setTaking(false);
    router.back();
  }

  if (!hasPermission) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.error}>Senna necesita acceso a la cámara para fotografiar el vehículo.</Text>
        <TouchableOpacity style={styles.backBtn} onPress={() => Linking.openSettings()}>
          <Text style={styles.backBtnText}>Abrir configuración</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.backBtn, { marginTop: 8, backgroundColor: '#555' }]} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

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

      <ShotGuideOverlay
        shotName={slug}
        roll={roll.value}
        progressDots={{ done: capturedCount, total: 18 }}
        onClose={() => router.back()}
      />

      {/* Shutter bar */}
      <View style={styles.shutterBar}>
        <View style={styles.shutterLeft}>
          <Text style={styles.shutterCounter}>{capturedCount}</Text>
        </View>
        <TouchableOpacity
          style={[styles.shutterBtn, taking && styles.shutterBtnDisabled]}
          onPress={handleShutter}
          disabled={taking}
          activeOpacity={0.6}
        >
          <View style={styles.shutterInner} />
        </TouchableOpacity>
        <View style={styles.shutterRight}>
          <Text style={styles.shutterCounter}>{capturedCount} / 18</Text>
        </View>
      </View>

      <ShotSuccessOverlay
        visible={showSuccess}
        shotName={slug}
        capturedCount={capturedCount}
        total={18}
        onDone={handleSuccessDone}
      />

      <QualityAlertSheet
        visible={showQuality}
        onRetry={() => { setShowQuality(false); setTaking(false); }}
        onKeep={() => { setShowQuality(false); handleSuccessDone(); }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered: { justifyContent: 'center', alignItems: 'center' },
  error: { color: '#fff', textAlign: 'center', fontSize: 16, marginBottom: 16 },
  backBtn: { backgroundColor: '#333', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 24 },
  backBtnText: { color: '#fff', fontSize: 16 },
  shutterBar: {
    position: 'absolute',
    bottom: 40, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 32,
  },
  shutterLeft: { width: 60, alignItems: 'flex-start' },
  shutterRight: { width: 60, alignItems: 'flex-end' },
  shutterCounter: { fontFamily: FontFamily.mono, fontSize: 13, color: 'rgba(255,255,255,0.65)' },
  shutterBtn: {
    width: 72, height: 72, borderRadius: 36,
    borderWidth: 4, borderColor: Colors.white,
    justifyContent: 'center', alignItems: 'center',
  },
  shutterBtnDisabled: { opacity: 0.4 },
  shutterInner: {
    width: 58, height: 58, borderRadius: 29,
    backgroundColor: Colors.white,
  },
});
