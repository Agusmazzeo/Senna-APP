import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Colors, Spacing, Radius, FontFamily, CameraHUD } from '@shared/ui/tokens';
import { useCameraStore } from '@store/index';
import { useCameraControls } from '@features/camera/hooks/useCameraControls';
import { useHasUltraWide } from '@features/camera/hooks/useCameraDevice';
import { EV_UI_STEP, clampExposure } from '@features/camera/utils/cameraSettings';

interface Props {
  visible: boolean;
  bottomOffset: number;   // pixels from physical bottom (CTA area bottom + gap)
  topOffset: number;      // pixels from physical top (below top bar)
}

export function CameraSettingsPanel({ visible, bottomOffset, topOffset }: Props) {
  const setExposureCompensation = useCameraStore((s) => s.setExposureCompensation);
  const setVideoStabilizationMode = useCameraStore((s) => s.setVideoStabilizationMode);
  const activeLens = useCameraStore((s) => s.activeLens);
  const setActiveLens = useCameraStore((s) => s.setActiveLens);

  const { zoom, setZoom, zoomPresets, ev, evRange, stabilizationModes, stabilizationMode } =
    useCameraControls();
  const hasUltraWide = useHasUltraWide();

  const stepExposure = (direction: 1 | -1) =>
    setExposureCompensation(clampExposure(ev + direction * EV_UI_STEP, evRange));

  if (!visible) return null;

  const panelBottom = bottomOffset + 24;  // 24 gap above CTA
  const panelTop = topOffset + 8;         // 8 gap below top bar

  return (
    <View style={[styles.panel, { bottom: panelBottom, top: panelTop }]}>
      <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
      {/* Exposure — only when the camera allows it */}
      {evRange != null && (
        <View style={styles.row}>
          <Text style={styles.label}>EV</Text>
          <View style={styles.controls}>
            <TouchableOpacity style={styles.stepBtn} onPress={() => stepExposure(-1)}>
              <Text style={styles.stepBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.valueText}>
              {ev >= 0 ? '+' : ''}{ev.toFixed(1)}
            </Text>
            <TouchableOpacity style={styles.stepBtn} onPress={() => stepExposure(1)}>
              <Text style={styles.stepBtnText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Zoom */}
      <View style={styles.row}>
        <Text style={styles.label}>ZOOM</Text>
        <View style={styles.controls}>
          {zoomPresets.map((z) => (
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

      {/* Stabilization — only when there is something to choose */}
      {stabilizationModes.length > 1 && (
      <View style={styles.row}>
        <Text style={styles.label}>STAB</Text>
        <View style={styles.controls}>
          {stabilizationModes.map((mode) => (
            <TouchableOpacity
              key={mode}
              style={[styles.segBtn, stabilizationMode === mode && styles.segBtnActive]}
              onPress={() => setVideoStabilizationMode(mode)}
            >
              <Text
                style={[
                  styles.segBtnText,
                  stabilizationMode === mode && styles.segBtnTextActive,
                ]}
              >
                {mode.toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      )}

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
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    // Anchored under the settings button, only as wide as its rows need
    position: 'absolute',
    right: Spacing.base,
    width: 280,
    backgroundColor: CameraHUD.glassBg,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.base,
    zIndex: 25,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  label: {
    color: CameraHUD.textDimmed,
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
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(255,255,255,0.08)',
    minWidth: 36,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: Colors.accent,
  },
  segBtnText: {
    color: CameraHUD.textDimmed,
    fontFamily: FontFamily.monoMedium,
    fontSize: 11,
    letterSpacing: 1,
  },
  segBtnTextActive: {
    color: Colors.white,
  },
});
