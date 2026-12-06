import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';
import type { FlashMode, LensType } from '@features/camera';

export type StabilizationMode = 'auto' | 'cinematic' | 'off';

interface CameraState {
  activeLens: LensType;
  flashMode: FlashMode;
  isHDREnabled: boolean;
  zoom: number;
  exposureCompensation: number;
  videoStabilizationMode: StabilizationMode;
  setActiveLens: (lens: LensType) => void;
  setFlashMode: (mode: FlashMode) => void;
  setHDR: (enabled: boolean) => void;
  setZoom: (zoom: number) => void;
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
      isHDREnabled: false,
      zoom: 1,
      exposureCompensation: 0,
      videoStabilizationMode: 'auto',
      setActiveLens: (lens) => set({ activeLens: lens }),
      setFlashMode: (mode) => set({ flashMode: mode }),
      setHDR: (enabled) => set({ isHDREnabled: enabled }),
      setZoom: (zoom) => set({ zoom }),
      setExposureCompensation: (ev) => set({ exposureCompensation: ev }),
      setVideoStabilizationMode: (mode) => set({ videoStabilizationMode: mode }),
    }),
    {
      name: 'camera-settings',
      storage: createJSONStorage(() => mmkvStorage),
    },
  ),
);
