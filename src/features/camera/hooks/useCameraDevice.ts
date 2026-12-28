import {
  useCameraDevice as useVisionCameraDevice,
  useCameraDevices,
} from 'react-native-vision-camera';
import { useCameraStore } from '@store/index';
import { zoomsToUltraWide } from '../utils/cameraSettings';

/**
 * Picks the back camera for the selected lens.
 *
 * Phones with a logical multi-camera keep one device for both lenses and switch
 * by zoom. Others need the separate ultra-wide device.
 */
export function useCameraDevice() {
  const activeLens = useCameraStore((s) => s.activeLens);
  const devices = useCameraDevices();
  const wideDevice = useVisionCameraDevice('back');

  if (activeLens === 'ultraWide' && wideDevice != null && !zoomsToUltraWide(wideDevice)) {
    return findUltraWide(devices) ?? wideDevice;
  }

  return wideDevice;
}

function findUltraWide(devices: ReturnType<typeof useCameraDevices>) {
  return devices.find(
    (d) => d.position === 'back' && d.physicalDevices.includes('ultra-wide-angle-camera'),
  );
}

/** Whether the phone can offer an ultra-wide lens at all. */
export function useHasUltraWide(): boolean {
  const devices = useCameraDevices();
  const wideDevice = useVisionCameraDevice('back');
  return (
    (wideDevice != null && zoomsToUltraWide(wideDevice)) || findUltraWide(devices) != null
  );
}
