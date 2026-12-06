import { useCameraFormat as useVisionCameraFormat } from 'react-native-vision-camera';
import type { CameraDevice } from 'react-native-vision-camera';
import { useCameraStore } from '@store/index';

/**
 * Selects the optimal CameraFormat from the given device.
 *
 * Targets 4K 60fps as the preferred format for maximum recording quality.
 * Falls back gracefully to whatever the device supports.
 * HDR is applied when enabled in the camera store.
 */
export function useCameraFormat(device: CameraDevice | undefined) {
  const isHDREnabled = useCameraStore((s) => s.isHDREnabled);

  return useVisionCameraFormat(device, [
    // Prefer 4K — best recording quality; frame processor handles it on modern devices
    { videoResolution: { width: 3840, height: 2160 } },
    // Prefer 60fps for smooth footage
    { fps: 60 },
    // Always want OIS / cinematic stabilization
    { videoStabilizationMode: 'auto' as const },
    // HDR when enabled in settings
    ...(isHDREnabled ? [{ videoHdr: true }] : []),
  ]);
}
