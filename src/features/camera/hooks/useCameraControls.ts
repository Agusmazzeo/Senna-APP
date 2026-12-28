import { useCallback, useMemo } from 'react';
import { getExposureStep } from '../../../../modules/camera-limits';
import { useCameraStore } from '@store/index';
import { useCameraDevice } from './useCameraDevice';
import { useCameraFormat } from './useCameraFormat';
import {
  clampExposure,
  exposureRange,
  resolveZoom,
  stabilizationModes,
  toDeviceExposure,
  zoomPresets,
  zoomsToUltraWide,
} from '../utils/cameraSettings';

/**
 * The active camera, its limits, and the stored settings adjusted to fit them.
 */
export function useCameraControls() {
  const device = useCameraDevice();
  const format = useCameraFormat(device);

  const activeLens = useCameraStore((s) => s.activeLens);
  const storedZoom = useCameraStore((s) => s.zoom);
  const storedEV = useCameraStore((s) => s.exposureCompensation);
  const storedStabilization = useCameraStore((s) => s.videoStabilizationMode);

  const setStoredZoom = useCameraStore((s) => s.setZoom);
  // Where zoom switches lenses, zooming below 1 also selects the ultra-wide
  const setZoom = useCallback(
    (zoom: number) => {
      const lens =
        device != null && zoomsToUltraWide(device)
          ? zoom < 1 ? 'ultraWide' : 'wide'
          : undefined;
      setStoredZoom(zoom, lens);
    },
    [device, setStoredZoom],
  );

  const exposureStep = useMemo(
    () => (device == null ? null : getExposureStep(device.id)),
    [device],
  );

  const evRange = device == null ? null : exposureRange(device, exposureStep);
  const ev = clampExposure(storedEV, evRange);
  const modes = stabilizationModes(format);

  return {
    device,
    format,
    setZoom,
    zoom: device == null ? 1 : resolveZoom(device, activeLens, storedZoom),
    zoomPresets: device == null ? [] : zoomPresets(device),
    evRange,
    ev,
    exposure: toDeviceExposure(ev, exposureStep),
    stabilizationModes: modes,
    stabilizationMode: modes.includes(storedStabilization) ? storedStabilization : ('off' as const),
  };
}
