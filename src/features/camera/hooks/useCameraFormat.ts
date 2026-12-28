import { useCameraFormat as useVisionCameraFormat } from 'react-native-vision-camera';
import type { CameraDevice } from 'react-native-vision-camera';

/**
 * Selects the optimal CameraFormat from the given device.
 *
 * Targets 4K 60fps as the preferred format for maximum recording quality.
 * Falls back gracefully to whatever the device supports.
 */
export function useCameraFormat(device: CameraDevice | undefined) {
  return useVisionCameraFormat(device, [
    // Prefer 4K — best recording quality; frame processor handles it on modern devices
    { videoResolution: { width: 3840, height: 2160 } },
    // Prefer 60fps for smooth footage
    { fps: 60 },
    // Prefer a format that can stabilize, so the user can turn it on
    { videoStabilizationMode: 'cinematic' as const },
  ]);
}
