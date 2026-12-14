import {
  useCameraDevice as useVisionCameraDevice,
  useCameraDevices,
} from 'react-native-vision-camera';
import { useCameraStore } from '@store/index';
import type { LensType } from '../types';

/**
 * Maps our internal LensType to VisionCamera's physical device type.
 * Falls back to 'back' (wide) if the requested lens is unavailable.
 */
export function useCameraDevice() {
  const activeLens = useCameraStore((s) => s.activeLens);
  const devices = useCameraDevices();

  // VisionCamera 4.x: useCameraDevice returns single best device
  // We need to pick based on lens preference
  const wideDevice = useVisionCameraDevice('back');
  const ultraWideDevice = devices.find(
    (d) =>
      d.position === 'back' &&
      d.physicalDevices.includes('ultra-wide-angle-camera'),
  );

  if (activeLens === 'ultraWide' && ultraWideDevice != null) {
    return ultraWideDevice;
  }

  return wideDevice;
}
