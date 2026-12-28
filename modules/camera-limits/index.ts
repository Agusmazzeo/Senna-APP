import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

interface CameraLimitsNativeModule {
  getExposureStep(cameraId: string): number | null;
}

const nativeModule = requireOptionalNativeModule<CameraLimitsNativeModule>('CameraLimits');

/**
 * EV represented by one unit of VisionCamera's `exposure` prop.
 * iOS takes EV directly. Android takes a device-specific step index.
 * Returns null when unknown (e.g. a build that predates this module).
 */
export function getExposureStep(cameraId: string): number | null {
  if (Platform.OS === 'ios') return 1;
  const step = nativeModule?.getExposureStep(cameraId);
  return step != null && step > 0 ? step : null;
}
