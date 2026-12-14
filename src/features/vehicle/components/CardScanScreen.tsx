import React, { useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera } from 'react-native-vision-camera';
import { router } from 'expo-router';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useVehicleStore } from '@store/index';
import { extractFromCard } from '../services/cardScanService';
import { Colors, TextStyle, Spacing, Radius } from '@shared/ui';

type ScreenState = 'idle' | 'processing' | 'error';

export function CardScanScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);
  const setDraft = useVehicleStore((s) => s.setDraft);
  const [screenState, setScreenState] = useState<ScreenState>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleCapture() {
    if (screenState === 'processing') return;
    setScreenState('processing');
    try {
      // In production: take photo first, then run OCR on photo.path
      // const photo = await cameraRef.current?.takePhoto({ flash: 'off' });
      const extracted = await extractFromCard('mock');
      setDraft(extracted);
      router.push('/(app)/vehicle-confirm');
      setScreenState('idle');
    } catch {
      setErrorMsg('No se pudo procesar la imagen. Intentá de nuevo.');
      setScreenState('error');
    }
  }

  if (device == null) {
    return (
      <SafeAreaView style={[styles.safe, styles.center]}>
        <TouchableOpacity style={styles.backFallback} onPress={() => router.back()}>
          <Text style={styles.backFallbackText}>‹ Volver</Text>
        </TouchableOpacity>
        <Text style={styles.noCamera}>Cámara no disponible</Text>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        device={device}
        {...(format != null && { format })}
        isActive={screenState !== 'processing'}
        photo={true}
      />

      {/* Top bar */}
      <SafeAreaView style={styles.topBar} pointerEvents="box-none">
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Escanear Cédula</Text>
        <View style={{ width: 44 }} />
      </SafeAreaView>

      {/* Card frame overlay */}
      <View style={styles.frameWrapper} pointerEvents="none">
        <View style={styles.cardFrame} />
        <Text style={styles.frameHint}>Encuadrá la Cédula Verde</Text>
      </View>

      {/* Processing overlay */}
      {screenState === 'processing' && (
        <View style={styles.processingOverlay}>
          <ActivityIndicator size="large" color={Colors.accent} />
          <Text style={styles.processingText}>Procesando…</Text>
        </View>
      )}

      {/* Error banner */}
      {screenState === 'error' && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorMsg}</Text>
          <TouchableOpacity onPress={() => setScreenState('idle')}>
            <Text style={styles.retryText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Capture button */}
      {screenState === 'idle' && (
        <View style={styles.captureBar}>
          <TouchableOpacity
            style={styles.captureBtn}
            onPress={handleCapture}
            activeOpacity={0.8}
          >
            <Text style={styles.captureBtnText}>Capturar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.black },
  container: { flex: 1, backgroundColor: Colors.black },
  center: { justifyContent: 'center', alignItems: 'center' },
  backFallback: { position: 'absolute', top: 60, left: Spacing.xl },
  backFallbackText: { ...TextStyle.body, color: Colors.accent },
  noCamera: { ...TextStyle.body, color: Colors.white },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    backgroundColor: 'transparent',
  },
  closeBtn: {
    width: 44, height: 44,
    borderRadius: Radius.full,
    backgroundColor: Colors.overlayMedium,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: { color: Colors.white, fontSize: 18 },
  topTitle: { ...TextStyle.heading3, color: Colors.white },

  frameWrapper: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardFrame: {
    width: '85%',
    aspectRatio: 1.586, // ISO 7810 ID-1: 85.6 × 54 mm
    borderWidth: 2,
    borderColor: Colors.accent,
    borderRadius: Radius.md,
    backgroundColor: 'transparent',
  },
  frameHint: {
    ...TextStyle.body,
    color: Colors.white,
    marginTop: Spacing.base,
    backgroundColor: Colors.overlayMedium,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },

  processingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: Colors.overlayDark,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.base,
  },
  processingText: { ...TextStyle.body, color: Colors.white },

  errorBanner: {
    position: 'absolute',
    bottom: 120,
    left: Spacing.xl,
    right: Spacing.xl,
    backgroundColor: Colors.dangerLight,
    borderRadius: Radius.md,
    padding: Spacing.base,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorBannerText: { ...TextStyle.body, color: Colors.dangerText },
  retryText: { ...TextStyle.cta, color: Colors.accent },

  captureBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: Spacing['3xl'],
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
  },
  captureBtn: {
    backgroundColor: Colors.accent,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing['4xl'],
    borderRadius: Radius.full,
  },
  captureBtnText: { ...TextStyle.ctaLarge, color: Colors.white },
});
