import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';

interface SettingsState {
  showGrid: boolean;
  showSilhouette: boolean;
  showHorizonLevel: boolean;
  hapticFeedback: boolean;
  setShowGrid: (v: boolean) => void;
  setShowSilhouette: (v: boolean) => void;
  setShowHorizonLevel: (v: boolean) => void;
  setHapticFeedback: (v: boolean) => void;
  hdrMode: boolean;
  autoUpload: boolean;
  wifiOnly: boolean;
  setHdrMode: (v: boolean) => void;
  setAutoUpload: (v: boolean) => void;
  setWifiOnly: (v: boolean) => void;
}

const mmkvStorage = {
  getItem: (name: string) => storage.getString(name) ?? null,
  setItem: (name: string, value: string) => storage.set(name, value),
  removeItem: (name: string) => storage.delete(name),
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      showGrid: true,
      showSilhouette: true,
      showHorizonLevel: true,
      hapticFeedback: true,
      hdrMode: false,
      autoUpload: true,
      wifiOnly: true,
      setHdrMode: (v) => set({ hdrMode: v }),
      setAutoUpload: (v) => set({ autoUpload: v }),
      setWifiOnly: (v) => set({ wifiOnly: v }),
      setShowGrid: (v) => set({ showGrid: v }),
      setShowSilhouette: (v) => set({ showSilhouette: v }),
      setShowHorizonLevel: (v) => set({ showHorizonLevel: v }),
      setHapticFeedback: (v) => set({ hapticFeedback: v }),
    }),
    {
      name: 'user-settings',
      storage: createJSONStorage(() => mmkvStorage),
    },
  ),
);
