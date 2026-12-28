import { create } from 'zustand';

type ApprovalStatus = 'approved' | 'retake' | 'discarded';

interface CaptureSessionState {
  vehicleID: string | null;
  activeShotlistItemSlug: string | null;
  activeShotlistItemID: string | null;
  activeItemDescription: string | null;
  shotlistTotal: number | null;
  capturedPhotos: Record<string, { uri: string; capturedAt: number; shotlistItemID?: string }>;
  approvalStatus: Record<string, ApprovalStatus>;
  /** Hero photo accepted on the capture screen, waiting for the detail screen to upload it. */
  pendingHeroPhoto: { vehicleID: string; uri: string } | null;
  setPendingHeroPhoto: (photo: { vehicleID: string; uri: string } | null) => void;
  setVehicleID: (id: string) => void;
  setActiveShotlistItemSlug: (slug: string | null) => void;
  setActiveShotlistItemID: (id: string | null) => void;
  setActiveItemDescription: (description: string | null) => void;
  setShotlistTotal: (total: number) => void;
  setCapturedPhoto: (slug: string, uri: string, shotlistItemID?: string) => void;
  setApprovalStatus: (slug: string, status: ApprovalStatus) => void;
  clearSession: () => void;
}

export const useCaptureSessionStore = create<CaptureSessionState>()((set) => ({
  vehicleID: null,
  activeShotlistItemSlug: null,
  activeShotlistItemID: null,
  activeItemDescription: null,
  shotlistTotal: null,
  capturedPhotos: {},
  approvalStatus: {},
  pendingHeroPhoto: null,
  setPendingHeroPhoto: (photo) => set({ pendingHeroPhoto: photo }),
  setVehicleID: (id) => set({ vehicleID: id }),
  setActiveShotlistItemSlug: (slug) => set({ activeShotlistItemSlug: slug }),
  setActiveShotlistItemID: (id) => set({ activeShotlistItemID: id }),
  setActiveItemDescription: (description) => set({ activeItemDescription: description }),
  setShotlistTotal: (total) => set({ shotlistTotal: total }),
  setCapturedPhoto: (slug, uri, shotlistItemID) =>
    set((state) => ({
      capturedPhotos: {
        ...state.capturedPhotos,
        [slug]: { uri, capturedAt: Date.now(), ...(shotlistItemID != null && { shotlistItemID }) },
      },
    })),
  setApprovalStatus: (slug, status) =>
    set((state) => ({
      approvalStatus: { ...state.approvalStatus, [slug]: status },
    })),
  clearSession: () =>
    set({ vehicleID: null, activeShotlistItemSlug: null, activeShotlistItemID: null, activeItemDescription: null, shotlistTotal: null, capturedPhotos: {}, approvalStatus: {} }),
}));
