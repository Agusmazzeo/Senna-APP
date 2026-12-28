import React, { useEffect, useRef, useState, useCallback } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Linking } from 'react-native';
import { Camera, useCameraPermission } from 'react-native-vision-camera';
import { useCameraControls } from '@features/camera/hooks/useCameraControls';
import { useCameraStore, useCaptureSessionStore } from '@store/index';
import { Colors, FontFamily, Spacing, StatusBanner, ZIndex } from '@shared/ui';
import { toFileUri } from '@shared/utils/fileUri';
import { router, useLocalSearchParams } from 'expo-router';
import { ShotGuideOverlay } from './ShotGuideOverlay';
import { ShotSuccessOverlay } from './ShotSuccessOverlay';
import { QualityAlertSheet } from './QualityAlertSheet';
import { CameraSettingsSheet } from './CameraSettingsSheet';

export function PhotoCaptureScreen() {
  // Set when taking a vehicle's hero photo instead of a shotlist angle
  const { heroVehicleId } = useLocalSearchParams<{ heroVehicleId?: string }>();
  const isHero = heroVehicleId != null;
  const { hasPermission, requestPermission } = useCameraPermission();
  const cameraRef = useRef<Camera>(null);
  const { device, format, zoom, exposure } = useCameraControls();

  const flashMode = useCameraStore((s) => s.flashMode);

  const activeSlug = useCaptureSessionStore((s) => s.activeShotlistItemSlug);
  const shotlistItemID = useCaptureSessionStore((s) => s.activeShotlistItemID);
  const activeDescription = useCaptureSessionStore((s) => s.activeItemDescription);
  const setPendingHeroPhoto = useCaptureSessionStore((s) => s.setPendingHeroPhoto);
  const slug = isHero ? 'Foto principal' : activeSlug;
  const description = isHero ? null : activeDescription;
  const capturedPhotos = useCaptureSessionStore((s) => s.capturedPhotos);
  const setCapturedPhoto = useCaptureSessionStore((s) => s.setCapturedPhoto);

  const [taking, setTaking] = useState(false);
  const [pendingPhotoPath, setPendingPhotoPath] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showQuality, setShowQuality] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission, requestPermission]);

  const capturedCount = Object.keys(capturedPhotos).length;

  const handleShutter = useCallback(async () => {
    if (cameraRef.current == null || slug == null || taking) return;
    setTaking(true);
    setCaptureError(null);
    try {
      const photo = await cameraRef.current.takePhoto({ flash: flashMode });
      setPendingPhotoPath(photo.path);
    } catch (err) {
      console.error('[PhotoCapture] takePhoto failed:', err);
      setCaptureError('No se pudo tomar la foto. Intenta de nuevo.');
      setTaking(false);
    }
  }, [slug, flashMode, taking]);

  function handleRetake() {
    setPendingPhotoPath(null);
    setTaking(false);
  }

  function handleKeep() {
    if (slug == null || pendingPhotoPath == null) return;
    if (isHero) {
      setPendingHeroPhoto({ vehicleID: heroVehicleId, uri: toFileUri(pendingPhotoPath) });
    } else {
      setCapturedPhoto(slug, toFileUri(pendingPhotoPath), shotlistItemID ?? undefined);
    }
    setPendingPhotoPath(null);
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
        isActive={pendingPhotoPath == null && !showSettings}
        photo={true}
        torch={flashMode === 'on' ? 'on' : 'off'}
        zoom={zoom}
        exposure={exposure}
        enableZoomGesture={false}
      />

      <ShotGuideOverlay
        shotName={slug}
        progressDots={{ done: capturedCount, total: isHero ? 0 : 18 }}
        description={description}
        onClose={() => router.back()}
        onSettingsPress={() => setShowSettings(true)}
      />

      {captureError != null && (
        <View style={styles.errorBannerWrap}>
          <StatusBanner
            variant="danger"
            message={captureError}
            onDismiss={() => setCaptureError(null)}
          />
        </View>
      )}

      {/* Shutter bar */}
      <View style={styles.shutterBar}>
        <View style={styles.shutterLeft}>
          {!isHero && <Text style={styles.shutterCounter}>{capturedCount}</Text>}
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
          {!isHero && <Text style={styles.shutterCounter}>{capturedCount} / 18</Text>}
        </View>
      </View>

      {/* Photo preview — user confirms or retakes */}
      <ShotSuccessOverlay
        visible={pendingPhotoPath != null}
        photoPath={pendingPhotoPath}
        shotName={slug}
        {...(!isHero && { capturedCount: capturedCount + 1, total: 18 })}
        onRetake={handleRetake}
        onDone={handleKeep}
      />

      <QualityAlertSheet
        visible={showQuality}
        onRetry={() => { setShowQuality(false); setTaking(false); }}
        onKeep={() => { setShowQuality(false); handleKeep(); }}
      />

      {/* Camera settings sheet */}
      <CameraSettingsSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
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
  errorBannerWrap: {
    position: 'absolute',
    top: 60,
    left: Spacing.xl,
    right: Spacing.xl,
    zIndex: ZIndex.overlay,
  },
  shutterInner: {
    width: 58, height: 58, borderRadius: 29,
    backgroundColor: Colors.white,
  },
});
