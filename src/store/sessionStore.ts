import { create } from 'zustand';
import type { PhotoSession, VehiclePhoto } from '@features/gallery';

interface SessionState {
  activeSession: PhotoSession | null;
  startSession: (vehicleId?: string) => void;
  addPhoto: (photo: VehiclePhoto) => void;
  endSession: () => void;
}

export const useSessionStore = create<SessionState>()((set, get) => ({
  activeSession: null,
  startSession: (vehicleId) =>
    set({
      activeSession: {
        id: `session-${Date.now()}`,
        ...(vehicleId !== undefined && { vehicleId }),
        createdAt: Date.now(),
        photos: [],
        isComplete: false,
      },
    }),
  addPhoto: (photo) => {
    const session = get().activeSession;
    if (!session) return;
    set({
      activeSession: {
        ...session,
        photos: [...session.photos, photo],
      },
    });
  },
  endSession: () =>
    set((state) => ({
      activeSession: state.activeSession
        ? { ...state.activeSession, isComplete: true }
        : null,
    })),
}));
