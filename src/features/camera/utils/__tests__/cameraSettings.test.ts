import type { CameraDevice, CameraDeviceFormat } from 'react-native-vision-camera';
import {
  clampExposure,
  exposureRange,
  resolveZoom,
  stabilizationModes,
  toDeviceExposure,
  zoomPresets,
} from '../cameraSettings';

// Limits read from a Galaxy S24 (camera 0)
const s24 = { minZoom: 0.6, maxZoom: 10, minExposure: -20, maxExposure: 20 } as CameraDevice;
const singleLens = { minZoom: 1, maxZoom: 1.5, minExposure: 0, maxExposure: 0 } as CameraDevice;

describe('resolveZoom', () => {
  it('reaches the ultra-wide by zooming out', () => {
    expect(resolveZoom(s24, 'ultraWide', 1)).toBe(0.6);
    expect(resolveZoom(s24, 'ultraWide', 0.8)).toBe(0.8);
  });

  it('keeps the wide lens at 1x or above', () => {
    expect(resolveZoom(s24, 'wide', 1)).toBe(1);
    expect(resolveZoom(s24, 'wide', 0.6)).toBe(1);
    expect(resolveZoom(s24, 'wide', 20)).toBe(10);
  });

  it('stays within a single lens camera', () => {
    expect(resolveZoom(singleLens, 'ultraWide', 1)).toBe(1);
    expect(resolveZoom(singleLens, 'wide', 2)).toBe(1.5);
  });
});

it('offers only zoom presets the camera can reach', () => {
  expect(zoomPresets(s24)).toEqual([1, 2]);
  expect(zoomPresets(singleLens)).toEqual([1]);
});

it('offers cinematic stabilization only when the format has it', () => {
  const withIt = { videoStabilizationModes: ['off', 'cinematic'] } as CameraDeviceFormat;
  const without = { videoStabilizationModes: ['off'] } as CameraDeviceFormat;
  expect(stabilizationModes(withIt)).toEqual(['off', 'cinematic']);
  expect(stabilizationModes(without)).toEqual(['off']);
  expect(stabilizationModes(undefined)).toEqual(['off']);
});

describe('exposure', () => {
  it('converts device steps to an EV range', () => {
    expect(exposureRange(s24, 0.1)).toEqual({ min: -2, max: 2 });
    expect(exposureRange(s24, 1 / 6)).toEqual({ min: -3, max: 3 });
  });

  it('is unavailable without a step size or a range', () => {
    expect(exposureRange(s24, null)).toBeNull();
    expect(exposureRange(singleLens, 0.1)).toBeNull();
  });

  it('sends the step index for the chosen EV', () => {
    expect(toDeviceExposure(0.5, 0.1)).toBe(5);
    expect(toDeviceExposure(-0.5, 0.1)).toBe(-5);
    expect(toDeviceExposure(1, 1)).toBe(1);
    expect(toDeviceExposure(1, null)).toBe(0);
  });

  it('clamps a stored value to the camera range', () => {
    expect(clampExposure(3, { min: -2, max: 2 })).toBe(2);
    expect(clampExposure(1, null)).toBe(0);
  });
});
