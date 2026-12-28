/**
 * Turns what the camera reports into the settings the user may choose,
 * and turns stored choices into values that are safe to send to the camera.
 */
import type { CameraDevice, CameraDeviceFormat } from 'react-native-vision-camera';
import type { LensType } from '../types';

export type StabilizationMode = 'off' | 'cinematic';

export const EV_UI_STEP = 0.5;
const ZOOM_PRESETS = [1, 2];

export interface ExposureRange {
  min: number; // EV
  max: number; // EV
}

/** A logical multi-camera reaches its ultra-wide lens by zooming below 1. */
export function zoomsToUltraWide(device: CameraDevice): boolean {
  return device.minZoom < 1;
}

export function resolveZoom(device: CameraDevice, lens: LensType, zoom: number): number {
  const clamped = Math.min(Math.max(zoom, device.minZoom), device.maxZoom);
  if (!zoomsToUltraWide(device)) return clamped;
  if (lens === 'ultraWide') return clamped < 1 ? clamped : device.minZoom;
  return Math.max(clamped, 1);
}

export function zoomPresets(device: CameraDevice): number[] {
  return ZOOM_PRESETS.filter((z) => z >= device.minZoom && z <= device.maxZoom);
}

export function stabilizationModes(format: CameraDeviceFormat | undefined): StabilizationMode[] {
  return format?.videoStabilizationModes.includes('cinematic') ? ['off', 'cinematic'] : ['off'];
}

/** Selectable EV range on a 0.5 grid, or null if exposure cannot be adjusted. */
export function exposureRange(device: CameraDevice, step: number | null): ExposureRange | null {
  if (step == null) return null;
  // The tolerance absorbs float error, e.g. 20 * (1/10 as a double).
  const toGrid = (ev: number, round: (n: number) => number) =>
    round(ev / EV_UI_STEP + (round === Math.ceil ? -1e-6 : 1e-6)) * EV_UI_STEP;
  const min = toGrid(device.minExposure * step, Math.ceil);
  const max = toGrid(device.maxExposure * step, Math.floor);
  return min < max ? { min, max } : null;
}

export function clampExposure(ev: number, range: ExposureRange | null): number {
  if (range == null) return 0;
  return Math.min(Math.max(ev, range.min), range.max);
}

/** Value for VisionCamera's `exposure` prop. */
export function toDeviceExposure(ev: number, step: number | null): number {
  return step == null ? 0 : Math.round(ev / step);
}
