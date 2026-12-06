import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Switch,
  StyleSheet,
} from 'react-native';
import { Colors, Spacing, Radius, FontFamily } from '@shared/ui/tokens';
import { useCameraStore } from '@store/index';
import { useCameraDevices } from 'react-native-vision-camera';
import type { StabilizationMode } from '@store/cameraStore';

interface Props {
  visible: boolean;
}

export function CameraSettingsPanel({ visible }: Props) {
  const zoom = useCameraStore((s) => s.zoom);
  const setZoom = useCameraStore((s) => s.setZoom);
  const exposureCompensation = useCameraStore((s) => s.exposureCompensation);
  const setExposureCompensation = useCameraStore((s) => s.setExposureCompensation);
  const videoStabilizationMode = useCameraStore((s) => s.videoStabilizationMode);
  const setVideoStabilizationMode = useCameraStore((s) => s.setVideoStabilizationMode);
  const isHDREnabled = useCameraStore((s) => s.isHDREnabled);
  const setHDR = useCameraStore((s) => s.setHDR);
  const activeLens = useCameraStore((s) => s.activeLens);
  const setActiveLens = useCameraStore((s) => s.setActiveLens);

  const devices = useCameraDevices();
  const hasUltraWide = devices.some(
    (d) => d.position === 'back' && d.physicalDevices.includes('ultra-wide-angle-camera'),
  );

  const clampEV = (val: number) => Math.round(Math.min(2, Math.max(-2, val)) * 10) / 10;

  if (!visible) return null;

  return (
    <View style={styles.panel}>
      {/* Exposure */}
      <View style={styles.row}>
        <Text style={styles.label}>EV</Text>
        <View style={styles.controls}>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setExposureCompensation(clampEV(exposureCompensation - 0.5))}
          >
            <Text style={styles.stepBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.valueText}>
            {exposureCompensation >= 0 ? '+' : ''}{exposureCompensation.toFixed(1)}
          </Text>
          <TouchableOpacity
            style={styles.stepBtn}
            onPress={() => setExposureCompensation(clampEV(exposureCompensation + 0.5))}
          >
            <Text style={styles.stepBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Zoom */}
      <View style={styles.row}>
        <Text style={styles.label}>ZOOM</Text>
        <View style={styles.controls}>
          {([1, 2] as const).map((z) => (
            <TouchableOpacity
              key={z}
              style={[styles.segBtn, zoom === z && styles.segBtnActive]}
              onPress={() => setZoom(z)}
            >
              <Text style={[styles.segBtnText, zoom === z && styles.segBtnTextActive]}>
                {z}×
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Stabilization */}
      <View style={styles.row}>
        <Text style={styles.label}>STAB</Text>
        <View style={styles.controls}>
          {(['auto', 'cinematic', 'off'] as StabilizationMode[]).map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[styles.segBtn, videoStabilizationMode === mode && styles.segBtnActive]}
              onPress={() => setVideoStabilizationMode(mode)}
            >
              <Text
                style={[
                  styles.segBtnText,
                  videoStabilizationMode === mode && styles.segBtnTextActive,
                ]}
              >
                {mode.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* HDR */}
      <View style={styles.row}>
        <Text style={styles.label}>HDR</Text>
        <Switch
          value={isHDREnabled}
          onValueChange={setHDR}
          trackColor={{ true: Colors.accent, false: 'rgba(255,255,255,0.2)' }}
          thumbColor={Colors.white}
        />
      </View>

      {/* Lens — only when ultraWide camera present */}
      {hasUltraWide && (
        <View style={styles.row}>
          <Text style={styles.label}>LENS</Text>
          <View style={styles.controls}>
            {(['wide', 'ultraWide'] as const).map((lens) => (
              <TouchableOpacity
                key={lens}
                style={[styles.segBtn, activeLens === lens && styles.segBtnActive]}
                onPress={() => setActiveLens(lens)}
              >
                <Text
                  style={[
                    styles.segBtnText,
                    activeLens === lens && styles.segBtnTextActive,
                  ]}
                >
                  {lens === 'wide' ? 'WIDE' : 'ULTRA'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: Spacing.base,
    right: Spacing.base,
    bottom: 130,
    backgroundColor: 'rgba(0,0,0,0.80)',
    borderRadius: Radius.lg,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
    zIndex: 25,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  label: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1.5,
    width: 50,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  stepBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    color: Colors.white,
    fontFamily: FontFamily.sansBold,
    fontSize: 18,
  },
  valueText: {
    color: Colors.white,
    fontFamily: FontFamily.monoMedium,
    fontSize: 14,
    minWidth: 44,
    textAlign: 'center',
  },
  segBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.xs,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  segBtnActive: {
    backgroundColor: Colors.accent,
  },
  segBtnText: {
    color: 'rgba(255,255,255,0.6)',
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1,
  },
  segBtnTextActive: {
    color: Colors.white,
  },
});
