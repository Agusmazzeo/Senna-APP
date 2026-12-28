import React, { useRef, useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  useAnimatedStyle,
  useAnimatedReaction,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import { Camera } from 'react-native-vision-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { GestureDetector, Gesture } from 'react-native-gesture-handler';
import { useCameraDevice } from '@features/camera/hooks/useCameraDevice';
import { useCameraFormat } from '@features/camera/hooks/useCameraFormat';
import { useVehicleDetection } from '../hooks/useVehicleDetection';
import { useVideoRecorder } from '../hooks/useVideoRecorder';
import { useTouchFocus } from '../hooks/useTouchFocus';
import { usePinchZoom } from '../hooks/usePinchZoom';
import { useOrientationGate } from '../hooks/useOrientationGate';
import { useRollAngle } from '../hooks/useRollAngle';
import { useAlignmentLock } from '../hooks/useAlignmentLock';
import { useWalkaroundTracker } from '../hooks/useWalkaroundTracker';
import { RecordingOverlay } from './RecordingOverlay';
import { CameraSettingsPanel } from './CameraSettingsPanel';
import { OrientationGateOverlay } from './OrientationGateOverlay';
import { CalibrationOverlay } from './CalibrationOverlay';
import { CountdownRingOverlay } from './CountdownRingOverlay';
import { TopDownRadarHUD } from './TopDownRadarHUD';
import { useRecordingStore, useCameraStore } from '@store/index';
import { useVehicleVideoStore } from '@store/vehicleVideoStore';
import { uploadVehicleVideo } from '../services/vehicleVideoUploadService';
import { CameraHUD, FontFamily } from '@shared/ui/tokens';
import type { RecordingStatus } from '@features/recording';

const AnimatedCamera = Animated.createAnimatedComponent(Camera);

// ─── Inline icon helpers — View-based, no font dependency ───────────────────
const closeBar: ViewStyle = {
  position: 'absolute',
  top: 7,
  left: 0,
  right: 0,
  height: 2,
  borderRadius: 1,
  backgroundColor: 'rgba(255,255,255,0.90)',
  transform: [{ rotate: '45deg' }],
};

function CloseIcon() {
  return (
    <View style={{ width: 16, height: 16 }}>
      <View style={closeBar} />
      <View style={[closeBar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}

function MenuIcon() {
  return (
    <View style={{ width: 16, height: 12, justifyContent: 'space-between' }}>
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={{
            height: 1.5,
            borderRadius: 1,
            backgroundColor: 'rgba(255,255,255,0.90)',
          }}
        />
      ))}
    </View>
  );
}

function getTopBarText(statusVal: RecordingStatus, progress: number, alertActive: boolean): string {
  if (statusVal === 'idle') return 'Posiciona el auto y presiona grabar';
  if (statusVal === 'calibrating') return 'Posiciona el auto y presiona grabar';
  if (statusVal === 'countdown') return 'Distancia ideal | Manten el telefono firme';
  if (statusVal === 'recording') {
    if (alertActive) return 'Mas despacio! Estas caminando muy rapido';
    return `Progreso: ${progress}%`;
  }
  return '';
}

export function RecordScreen() {
  const { vehicleId } = useLocalSearchParams<{ vehicleId?: string }>();
  const cameraRef = useRef<Camera>(null);
  const device = useCameraDevice();
  const format = useCameraFormat(device);

  const status = useRecordingStore((s) => s.status);
  const setStatus = useRecordingStore((s) => s.setStatus);
  const latestVideoPath = useRecordingStore((s) => s.latestVideoPath);

  const exposureCompensation = useCameraStore((s) => s.exposureCompensation);
  const videoStabilizationMode = useCameraStore((s) => s.videoStabilizationMode);
  const isHDREnabled = useCameraStore((s) => s.isHDREnabled);
  const storeZoom = useCameraStore((s) => s.zoom);

  const [settingsVisible, setSettingsVisible] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const setVideoUploadStatus = useVehicleVideoStore((s) => s.setUploadStatus);
  const setVideoUploadError = useVehicleVideoStore((s) => s.setUploadError);
  const resetVideoUpload = useVehicleVideoStore((s) => s.reset);

  const { frameProcessor, detectionBBox } = useVehicleDetection();
  const { startRecording, stopRecording } = useVideoRecorder(cameraRef, vehicleId ?? null);
  const { focusRing, handleFocusTap } = useTouchFocus(cameraRef);
  const { zoom, gesture: pinchGesture } = usePinchZoom(device, storeZoom, () => {});

  // Orientation gate + roll angle sensor hooks
  const { isLandscape, orientation: deviceOrientation } = useOrientationGate();
  const rollDeg = useRollAngle();

  // Alignment quality score — advisory only, does not gate recording
  const { qualityScore, pillText } = useAlignmentLock({ detectionBBox, rollDeg });

  // Walkaround tracker: gyro-based progress SharedValues
  const { maxAngleReachedSV, captureAlertSV } = useWalkaroundTracker(status, rollDeg);

  // SharedValues — must be declared before any useAnimatedReaction that references them
  const elapsedSeconds = useSharedValue(0);
  const elapsedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Bridge SharedValues to React state (throttled, not 60Hz)
  const [progressPct, setProgressPct] = useState(0);
  const [alertActive, setAlertActive] = useState(false);
  const [timerText, setTimerText] = useState('00:00');

  useAnimatedReaction(
    () => Math.round((maxAngleReachedSV.value / 360) * 100),
    (pct) => { runOnJS(setProgressPct)(pct); },
  );

  useAnimatedReaction(
    () => captureAlertSV.value,
    (alert) => { runOnJS(setAlertActive)(alert); },
  );

  useAnimatedReaction(
    () => Math.floor(elapsedSeconds.value),
    (secs) => {
      const m = Math.floor(secs / 60);
      const s = secs % 60;
      runOnJS(setTimerText)(
        `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`,
      );
    },
  );

  // Auto-stop at 360 degrees
  useAnimatedReaction(
    () => maxAngleReachedSV.value,
    (angle, prev) => {
      if (angle >= 360 && (prev == null || prev < 360)) {
        runOnJS(stopRecording)();
      }
    },
  );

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

  // Upload video then navigate to vehicle detail when recording save is complete
  useEffect(() => {
    if (status !== 'complete' || latestVideoPath == null) return;
    setStatus('idle');

    if (vehicleId == null) {
      router.replace('/(app)/menu');
      return;
    }

    const recording = useRecordingStore.getState().savedRecordings.find(
      (r) => r.videoPath === latestVideoPath || `file://${r.videoPath}` === latestVideoPath,
    );

    if (recording == null) {
      router.replace({ pathname: '/(app)/vehicle-detail', params: { id: vehicleId } });
      return;
    }

    resetVideoUpload();
    setIsUploading(true);
    setVideoUploadStatus('uploading');
    uploadVehicleVideo(vehicleId, recording.videoPath, recording.sensorLog ?? null, recording.durationSeconds)
      .then(() => { setVideoUploadStatus('success'); })
      .catch((e: unknown) => {
        setVideoUploadStatus('error');
        setVideoUploadError((e as Error)?.message ?? 'Upload failed');
      })
      .finally(() => {
        setIsUploading(false);
        router.replace({ pathname: '/(app)/vehicle-detail', params: { id: vehicleId } });
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, latestVideoPath, vehicleId]);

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

  // --- CTA animation ---
  const ctaInnerScale = useSharedValue(CameraHUD.ctaInnerIdle / CameraHUD.ctaInnerReady);
  const ctaInnerOpacity = useSharedValue(0.18);

  useEffect(() => {
    if (status === 'recording') {
      ctaInnerScale.value = withSpring(0.82, { damping: 14, stiffness: 160 });
      ctaInnerOpacity.value = withTiming(1, { duration: 150 });
    } else {
      ctaInnerScale.value = withSpring(
        CameraHUD.ctaInnerIdle / CameraHUD.ctaInnerReady,
        { damping: 14, stiffness: 160 },
      );
      ctaInnerOpacity.value = withTiming(0.18, { duration: 250 });
    }
  }, [status, ctaInnerScale, ctaInnerOpacity]);

  const animatedInnerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ctaInnerScale.value }],
    opacity: ctaInnerOpacity.value,
  }));

  if (device == null) return null;

  // Guide silhouette visible during pre-recording calibration states
  const showGuide = status === 'idle' || status === 'calibrating' || status === 'countdown';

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

      {/* L-brackets + horizon — calibration states (no text — text is in controls wrapper) */}
      {showGuide && (
        <CalibrationOverlay
          rollDeg={rollDeg}
          qualityScore={qualityScore}
        />
      )}

      {/* Countdown ring — countdown state only */}
      {status === 'countdown' && (
        <CountdownRingOverlay onComplete={() => { startRecording(); }} />
      )}

      {/* Touch-to-focus ring — Skia canvas only */}
      <RecordingOverlay focusRing={focusRing} />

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
        <CameraSettingsPanel
          visible={settingsVisible}
          bottomOffset={bottomSafePad + CameraHUD.ctaOuterSize + 24}
          topOffset={topSafePad + CameraHUD.btnSize + 8}
        />

        {/* Top bar: back (left) + status text (center) + settings (right) */}
        <View style={[styles.topBar, { paddingTop: topSafePad + 8 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.topButton}>
            <CloseIcon />
          </TouchableOpacity>
          <Text style={styles.topBarText}>
            {getTopBarText(status, progressPct, alertActive)}
          </Text>
          {status !== 'recording' && (
            <TouchableOpacity
              onPress={() => setSettingsVisible((v) => !v)}
              style={[styles.topButton, settingsVisible && styles.topButtonActive]}
            >
              <MenuIcon />
            </TouchableOpacity>
          )}
        </View>

        {/* Guidance pill — positioning feedback during idle/calibrating */}
        {showGuide && (
          <View style={[styles.pillContainer, { top: topSafePad + 56 }]} pointerEvents="none">
            <View style={styles.pill}>
              <Text style={styles.pillText}>{pillText}</Text>
            </View>
          </View>
        )}

        {/* Timer — top-right while recording */}
        {status === 'recording' && (
          <View style={[styles.timerContainer, { top: topSafePad + 14 }]} pointerEvents="none">
            <Text style={styles.timerText}>{timerText}</Text>
          </View>
        )}

        {/* Speed badge — bottom-right while recording */}
        {status === 'recording' && (
          <View style={[styles.speedBadge, { bottom: bottomSafePad + CameraHUD.ctaOuterSize + 32 }]} pointerEvents="none">
            <View style={[styles.speedPill, alertActive && styles.speedPillAlert]}>
              <Text style={styles.speedText}>
                {alertActive ? 'Vas muy rapido' : 'Velocidad optima'}
              </Text>
            </View>
          </View>
        )}

        {/* Warning banner — below top bar when alert active */}
        {status === 'recording' && alertActive && (
          <View style={[styles.warningBanner, { top: topSafePad + 56 }]} pointerEvents="none">
            <Text style={styles.warningText}>Endereza el telefono y reduce el paso</Text>
          </View>
        )}

        {/* Bottom-left: radar HUD */}
        <View style={[styles.radarPosition, { bottom: bottomSafePad + 24 }]}>
          <TopDownRadarHUD status={status} maxAngleReachedSV={maxAngleReachedSV} />
        </View>

        {/* Bottom-right: CTA (disabled during idle/calibrating, hidden during countdown) */}
        {status !== 'countdown' && (
          <View style={[styles.ctaArea, { bottom: bottomSafePad + 24 }]}>
            {/* Outer ring */}
            <TouchableOpacity
              onPress={
                status === 'recording'
                  ? () => void stopRecording()
                  : status === 'idle' || status === 'calibrating'
                    ? () => setStatus('countdown')
                    : undefined
              }
              activeOpacity={0.8}
              style={[
                styles.ctaOuter,
                status === 'recording' && styles.ctaOuterRecording,
              ]}
            >
              {/* Inner disc */}
              <Animated.View
                style={[
                  styles.ctaInner,
                  status === 'recording' && styles.ctaInnerRecording,
                  animatedInnerStyle,
                ]}
              >
                {/* Stop icon — white square inside the red disc */}
                {status === 'recording' && <View style={styles.stopIcon} />}
              </Animated.View>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Orientation gate overlay — renders over everything */}
      <OrientationGateOverlay visible={status === 'orientation-gate'} />

      {/* Upload overlay — shown after recording while video uploads */}
      {isUploading && (
        <View style={styles.uploadOverlay}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.uploadOverlayText}>Subiendo video 360°…</Text>
        </View>
      )}
    </View>
  );
}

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
  topBarText: {
    flex: 1,
    color: 'rgba(255,255,255,0.90)',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 14,
    textAlign: 'center',
    marginHorizontal: 8,
  },
  topButton: {
    width: CameraHUD.btnSize,
    height: CameraHUD.btnSize,
    borderRadius: CameraHUD.btnRadius,
    backgroundColor: CameraHUD.btnBg,
    borderWidth: 1,
    borderColor: CameraHUD.btnBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topButtonActive: {
    backgroundColor: CameraHUD.btnBgActive,
    borderColor: CameraHUD.btnBorderActive,
  },

  ctaArea: {
    position: 'absolute',
    right: 24,
    alignItems: 'center',
  },
  radarPosition: {
    position: 'absolute',
    left: 24,
  },

  // CTA outer ring (always present — provides touch target)
  ctaOuter: {
    width: CameraHUD.ctaOuterSize,
    height: CameraHUD.ctaOuterSize,
    borderRadius: CameraHUD.ctaOuterSize / 2,
    borderWidth: CameraHUD.ctaOuterBorder,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaOuterReady: {
    borderColor: CameraHUD.colorSuccess,
  },
  ctaOuterRecording: {
    borderColor: CameraHUD.colorDanger,
  },
  ctaOuterDisabled: {
    opacity: 0.35,
  },

  // CTA inner disc
  ctaInner: {
    width: CameraHUD.ctaInnerReady,
    height: CameraHUD.ctaInnerReady,
    borderRadius: CameraHUD.ctaInnerReady / 2,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaInnerRecording: {
    backgroundColor: CameraHUD.colorDanger,
  },

  // Stop icon inside recording disc
  stopIcon: {
    width: 20,
    height: 20,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },

  pillContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: 'rgba(18,22,28,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  pillText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 13,
  },
  timerContainer: {
    position: 'absolute',
    right: 20,
  },
  timerText: {
    color: 'rgba(255,255,255,0.90)',
    fontFamily: FontFamily.monoMedium,
    fontSize: 14,
    letterSpacing: 1,
  },
  speedBadge: {
    position: 'absolute',
    right: 20,
  },
  speedPill: {
    backgroundColor: 'rgba(21,128,61,0.85)',
    borderWidth: 1,
    borderColor: '#22C55E',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  speedPillAlert: { backgroundColor: 'rgba(180,83,9,0.85)', borderColor: '#F59E0B' },
  speedText: { color: '#FFFFFF', fontFamily: FontFamily.monoMedium, fontSize: 11 },
  warningBanner: {
    position: 'absolute',
    left: 60,
    right: 60,
    backgroundColor: 'rgba(180,83,9,0.85)',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  warningText: { color: '#FFF', fontFamily: FontFamily.sansSemiBold, fontSize: 13 },

  letterboxBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#000',
    zIndex: 15, // above camera, below UI controls (zIndex 20+)
  },

  uploadOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.80)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
    zIndex: 100,
  },
  uploadOverlayText: {
    color: '#FFFFFF',
    fontFamily: FontFamily.sansSemiBold,
    fontSize: 16,
  },
});
