import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';
import type { FlashMode, LensType } from '@features/camera';
import type { StabilizationMode } from '@features/camera/utils/cameraSettings';

export type { StabilizationMode };

interface CameraState {
  activeLens: LensType;
  flashMode: FlashMode;
  zoom: number;
  exposureCompensation: number;
  videoStabilizationMode: StabilizationMode;
  setActiveLens: (lens: LensType) => void;
  setFlashMode: (mode: FlashMode) => void;
  setZoom: (zoom: number, lens?: LensType) => void;
  setExposureCompensation: (ev: number) => void;
  setVideoStabilizationMode: (mode: StabilizationMode) => void;
}

const mmkvStorage = {
  getItem: (name: string) => storage.getString(name) ?? null,
  setItem: (name: string, value: string) => storage.set(name, value),
  removeItem: (name: string) => storage.delete(name),
};

export const useCameraStore = create<CameraState>()(
  persist(
    (set) => ({
      activeLens: 'wide',
      flashMode: 'auto',
      zoom: 1,
      exposureCompensation: 0,
      videoStabilizationMode: 'off',
      // Choosing a lens returns to its native zoom
      setActiveLens: (lens) => set({ activeLens: lens, zoom: 1 }),
      setFlashMode: (mode) => set({ flashMode: mode }),
      setZoom: (zoom, lens) => set(lens ? { zoom, activeLens: lens } : { zoom }),
      setExposureCompensation: (ev) => set({ exposureCompensation: ev }),
      setVideoStabilizationMode: (mode) => set({ videoStabilizationMode: mode }),
    }),
    {
      name: 'camera-settings',
      storage: createJSONStorage(() => mmkvStorage),
      // v1 dropped HDR and the 'auto' stabilization mode, which Android treated as off
      version: 1,
      migrate: (persisted) => {
        const { isHDREnabled: _removed, ...state } = persisted as Record<string, unknown>;
        return {
          ...state,
          videoStabilizationMode:
            state.videoStabilizationMode === 'cinematic' ? 'cinematic' : 'off',
        } as CameraState;
      },
    },
  ),
);
