import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useSharedValue, useAnimatedProps } from 'react-native-reanimated';
import { Camera } from 'react-native-vision-camera';
import { router } from 'expo-router';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useVehicleDetection } from '../hooks/useVehicleDetection';
import { useVideoRecorder } from '../hooks/useVideoRecorder';
import { useTouchFocus } from '../hooks/useTouchFocus';
import { usePinchZoom } from '../hooks/usePinchZoom';
import { useDeviceOrientation } from '../hooks/useDeviceOrientation';
import { RecordingOverlay } from './RecordingOverlay';
import { CameraSettingsPanel } from './CameraSettingsPanel';
import { VehicleOverlay } from '@features/vehicle-guides/components/VehicleOverlay';
import { VEHICLE_GUIDES } from '@features/vehicle-guides/data/angles';
import { useRecordingStore, useCameraStore } from '@store/index';

const AnimatedCamera = Animated.createAnimatedComponent(Camera);

const GUIDE = VEHICLE_GUIDES['driver-side']!;

export function RecordScreen() {
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);

  const status = useRecordingStore((s) => s.status);
  const setStatus = useRecordingStore((s) => s.setStatus);
  const detectionConfidence = useRecordingStore((s) => s.currentVehicleDetectionConfidence);
  const latestSensorSample = useRecordingStore((s) => s.latestSensorSample);
  const latestVideoPath = useRecordingStore((s) => s.latestVideoPath);

  const exposureCompensation = useCameraStore((s) => s.exposureCompensation);
  const videoStabilizationMode = useCameraStore((s) => s.videoStabilizationMode);
  const isHDREnabled = useCameraStore((s) => s.isHDREnabled);
  const storeZoom = useCameraStore((s) => s.zoom);

  const [settingsVisible, setSettingsVisible] = useState(false);

  const { frameProcessor, detectionBBox } = useVehicleDetection();
  const { startRecording, stopRecording } = useVideoRecorder(cameraRef);
  const { focusRing, handleFocusTap } = useTouchFocus(cameraRef);
  const { zoom, gesture: pinchGesture } = usePinchZoom(device, storeZoom, () => {});

  // Sync settings panel zoom → SharedValue (UI thread, no re-render)
  useEffect(() => {
    zoom.value = storeZoom;
  }, [storeZoom, zoom]);

  const animatedCameraProps = useAnimatedProps(() => ({ zoom: zoom.value }));

  // Tap-to-focus gesture — runs on JS thread to call handleFocusTap
  const tapGesture = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => { handleFocusTap(e.x, e.y); });

  const cameraGesture = Gesture.Simultaneous(pinchGesture, tapGesture);

  // SharedValues for Skia overlays — updated on JS thread, read on UI thread
  const vibrationMagnitude = useSharedValue(0);
  const elapsedSeconds = useSharedValue(0);
  const detectionConfidenceSV = useSharedValue(0);
  const pitchSV = useSharedValue(0);
  const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Sync vibration magnitude from latest sensor sample
  useEffect(() => {
    if (latestSensorSample != null) {
      vibrationMagnitude.value = latestSensorSample.vibrationMagnitude;
    }
  }, [latestSensorSample, vibrationMagnitude]);

  // Sync detection confidence → SharedValue (drives guide colour)
  useEffect(() => {
    detectionConfidenceSV.value = detectionConfidence;
  }, [detectionConfidence, detectionConfidenceSV]);

  // Drive elapsed timer while recording
  useEffect(() => {
    if (status === 'recording') {
      elapsedSeconds.value = 0;
      elapsedIntervalRef.current = setInterval(() => {
        elapsedSeconds.value += 1;
      }, 1000);
    } else {
      if (elapsedIntervalRef.current != null) {
        clearInterval(elapsedIntervalRef.current);
        elapsedIntervalRef.current = null;
      }
    }
    return () => {
      if (elapsedIntervalRef.current != null) {
        clearInterval(elapsedIntervalRef.current);
        elapsedIntervalRef.current = null;
      }
    };
  }, [status, elapsedSeconds]);

  // Update detection status from frame processor confidence
  useEffect(() => {
    if (status === 'idle' || status === 'vehicle-detected') {
      setStatus(detectionConfidence >= 0.55 ? 'vehicle-detected' : 'idle');
    }
  }, [detectionConfidence, status, setStatus]);

  // Navigate to preview when recording save is complete
  useEffect(() => {
    if (status === 'complete' && latestVideoPath != null) {
      setStatus('idle');
      router.replace({
        pathname: '/(app)/preview' as never,
        params: { videoPath: latestVideoPath, mode: 'preview' },
      });
    }
  }, [status, latestVideoPath, setStatus]);

  const handleCTA = useCallback(() => {
    if (status === 'idle' || status === 'vehicle-detected') startRecording();
    else if (status === 'recording') void stopRecording();
  }, [status, startRecording, stopRecording]);

  const deviceOrientation = useDeviceOrientation();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isPortrait = deviceOrientation === 'portrait';

  // Map safe-area insets to the rotating wrapper's coordinate space.
  // In landscape-left the wrapper's "top" faces the physical left edge;
  // in landscape-right it faces the physical right edge.
  const topSafePad = isPortrait
    ? insets.top
    : deviceOrientation === 'landscape-left'
      ? insets.left
      : insets.right;
  const bottomSafePad = isPortrait
    ? insets.bottom
    : deviceOrientation === 'landscape-left'
      ? insets.right
      : insets.left;

  // Portrait letterbox: black bars confine the view to a 16:9 horizontal strip
  const cropZoneHeight = width * (9 / 16);
  const barHeight = isPortrait ? (height - cropZoneHeight) / 2 : 0;

  // Rotating controls wrapper — landscape tilts all controls to match physical orientation
  const controlsWrapperStyle = useMemo((): ViewStyle => {
    if (isPortrait) {
      return { position: 'absolute', top: 0, left: 0, bottom: 0, right: 0, zIndex: 30 };
    }
    // landscape-left (phone rotated CW): rotate wrapper -90° so its "top" faces physical top
    // landscape-right (phone rotated CCW): rotate wrapper +90°
    const angle = deviceOrientation === 'landscape-left' ? '-90deg' : '90deg';
    return {
      position: 'absolute',
      width: height,   // swapped: fills landscape width
      height: width,   // swapped: fills landscape height
      top: (height - width) / 2,
      left: (width - height) / 2,
      transform: [{ rotate: angle }],
      zIndex: 30,
    };
  }, [isPortrait, deviceOrientation, width, height]);

  if (device == null) return null;

  const ctaEnabled = status === 'idle' || status === 'vehicle-detected' || status === 'recording';

  // Guide is only visible before recording starts — disappears during walk-around
  const showGuide = status === 'idle' || status === 'vehicle-detected';

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      <GestureDetector gesture={cameraGesture}>
        <View style={StyleSheet.absoluteFill}>
          <AnimatedCamera
            ref={cameraRef}
            style={StyleSheet.absoluteFill}
            device={device}
            {...(format != null && { format })}
            isActive={true}
            video={true}
            audio={false}
            frameProcessor={frameProcessor}
            animatedProps={animatedCameraProps}
            outputOrientation="device"
            exposure={exposureCompensation}
            videoStabilizationMode={videoStabilizationMode}
            videoHdr={isHDREnabled}
            enableZoomGesture={false}
          />
        </View>
      </GestureDetector>

      {/* Vehicle guide silhouette — hidden once recording begins */}
      {showGuide && (
        <VehicleOverlay
          guide={GUIDE}
          pitch={pitchSV}
          detectionConfidence={detectionConfidenceSV}
          deviceOrientation={deviceOrientation}
        />
      )}

      {/* Shaking bar + recording ring */}
      <RecordingOverlay
        detectionBBox={detectionBBox}
        vibrationMagnitude={vibrationMagnitude}
        elapsedSeconds={elapsedSeconds}
        focusRing={focusRing}
      />

      {/* Portrait letterbox bars — black out above and below the 16:9 crop zone */}
      {isPortrait && (
        <>
          <View style={[styles.letterboxBar, { height: barHeight, top: 0 }]} />
          <View style={[styles.letterboxBar, { height: barHeight, bottom: 0 }]} />
        </>
      )}

      {/* Controls wrapper — rotates with device so back/settings are always at physical top,
          CTA always at physical bottom, regardless of landscape/portrait */}
      <View style={controlsWrapperStyle}>
        {/* Camera settings panel — rotates with controls */}
        <CameraSettingsPanel visible={settingsVisible} />

        {/* Top bar: back (left) + settings (right) */}
        <View style={[styles.topBar, { paddingTop: topSafePad + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.topButton}>
            <Text style={styles.topButtonText}>✕</Text>
          </TouchableOpacity>
          {status !== 'recording' && (
            <TouchableOpacity
              onPress={() => setSettingsVisible((v) => !v)}
              style={[styles.topButton, settingsVisible && styles.topButtonActive]}
            >
              <Text style={styles.topButtonText}>⚙</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* CTA button — always at physical bottom of phone */}
        <View style={[styles.ctaArea, { bottom: bottomSafePad + 24 }]}>
          <TouchableOpacity
            onPress={handleCTA}
            disabled={!ctaEnabled}
            activeOpacity={0.75}
            style={[
              styles.ctaButton,
              status === 'idle' && styles.ctaIdle,
              status === 'vehicle-detected' && styles.ctaReady,
              status === 'recording' && styles.ctaRecording,
              (status === 'stopping' || status === 'complete') && styles.ctaStopping,
            ]}
          >
            {status === 'recording' && <View style={styles.stopIcon} />}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const CTA_SIZE = 72;
const CTA_IDLE_SIZE = 48;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },

  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topButtonActive: {
    backgroundColor: 'rgba(14,165,233,0.4)',
    borderColor: '#0EA5E9',
  },
  topButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },

  ctaArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  ctaButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaIdle: {
    width: CTA_IDLE_SIZE,
    height: CTA_IDLE_SIZE,
    borderRadius: CTA_IDLE_SIZE / 2,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  ctaReady: {
    width: CTA_SIZE,
    height: CTA_SIZE,
    borderRadius: CTA_SIZE / 2,
    backgroundColor: '#FFFFFF',
  },
  ctaRecording: {
    width: CTA_SIZE,
    height: CTA_SIZE,
    borderRadius: CTA_SIZE / 2,
    backgroundColor: '#FF3B30',
  },
  ctaStopping: {
    width: CTA_SIZE,
    height: CTA_SIZE,
    borderRadius: CTA_SIZE / 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  stopIcon: {
    width: 18,
    height: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
  },
  letterboxBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#000',
    zIndex: 15, // above camera, below UI controls (zIndex 20+)
  },
});
