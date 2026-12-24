import { create } from 'zustand';

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';

interface VehicleVideoState {
  uploadStatus: UploadStatus;
  uploadProgress: number; // 0-1
  uploadError: string | null;
  lastUploadedVehicleId: string | null;

  setUploadStatus: (status: UploadStatus) => void;
  setUploadProgress: (progress: number) => void;
  setUploadError: (error: string | null) => void;
  setLastUploadedVehicleId: (id: string | null) => void;
  reset: () => void;
}

export const useVehicleVideoStore = create<VehicleVideoState>()((set) => ({
  uploadStatus: 'idle',
  uploadProgress: 0,
  uploadError: null,
  lastUploadedVehicleId: null,

  setUploadStatus: (status) => set({ uploadStatus: status }),
  setUploadProgress: (progress) => set({ uploadProgress: progress }),
  setUploadError: (error) => set({ uploadError: error }),
  setLastUploadedVehicleId: (id) => set({ lastUploadedVehicleId: id }),
  reset: () =>
    set({
      uploadStatus: 'idle',
      uploadProgress: 0,
      uploadError: null,
      lastUploadedVehicleId: null,
    }),
}));
