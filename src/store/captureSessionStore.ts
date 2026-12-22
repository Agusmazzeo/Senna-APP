import { create } from 'zustand';

type ApprovalStatus = 'approved' | 'retake' | 'discarded';

interface CaptureSessionState {
  vehicleID: string | null;
  activeShotlistItemSlug: string | null;
  activeItemDescription: string | null;
  capturedPhotos: Record<string, { uri: string; capturedAt: number }>;
  approvalStatus: Record<string, ApprovalStatus>;
  setVehicleID: (id: string) => void;
  setActiveShotlistItemSlug: (slug: string | null) => void;
  setActiveItemDescription: (description: string | null) => void;
  setCapturedPhoto: (slug: string, uri: string) => void;
  setApprovalStatus: (slug: string, status: ApprovalStatus) => void;
  clearSession: () => void;
}

export const useCaptureSessionStore = create<CaptureSessionState>()((set) => ({
  vehicleID: null,
  activeShotlistItemSlug: null,
  activeItemDescription: null,
  capturedPhotos: {},
  approvalStatus: {},
  setVehicleID: (id) => set({ vehicleID: id }),
  setActiveShotlistItemSlug: (slug) => set({ activeShotlistItemSlug: slug }),
  setActiveItemDescription: (description) => set({ activeItemDescription: description }),
  setCapturedPhoto: (slug, uri) =>
    set((state) => ({
      capturedPhotos: { ...state.capturedPhotos, [slug]: { uri, capturedAt: Date.now() } },
    })),
  setApprovalStatus: (slug, status) =>
    set((state) => ({
      approvalStatus: { ...state.approvalStatus, [slug]: status },
    })),
  clearSession: () =>
    set({ vehicleID: null, activeShotlistItemSlug: null, activeItemDescription: null, capturedPhotos: {}, approvalStatus: {} }),
}));
