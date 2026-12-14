import { create } from 'zustand';

interface CaptureSessionState {
  vehicleID: string | null;
  activeShotlistItemSlug: string | null;
  capturedPhotos: Record<string, { uri: string }>;
  setVehicleID: (id: string) => void;
  setActiveShotlistItemSlug: (slug: string | null) => void;
  setCapturedPhoto: (slug: string, uri: string) => void;
  clearSession: () => void;
}

export const useCaptureSessionStore = create<CaptureSessionState>()((set) => ({
  vehicleID: null,
  activeShotlistItemSlug: null,
  capturedPhotos: {},
  setVehicleID: (id) => set({ vehicleID: id }),
  setActiveShotlistItemSlug: (slug) => set({ activeShotlistItemSlug: slug }),
  setCapturedPhoto: (slug, uri) =>
    set((state) => ({
      capturedPhotos: { ...state.capturedPhotos, [slug]: { uri } },
    })),
  clearSession: () =>
    set({ vehicleID: null, activeShotlistItemSlug: null, capturedPhotos: {} }),
}));
