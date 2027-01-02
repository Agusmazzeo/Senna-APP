import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { zustandStorage } from '@shared/native-config/zustandStorage';
import type { VehicleVideoData } from '@features/vehicle/hooks/useVehicleVideo';

export type VideoUploadState = 'queued' | 'uploading' | 'confirming' | 'failed';

export interface VideoUploadEntry {
  vehicleId: string;
  videoPath: string;
  sensorLogPath: string | null;
  durationSeconds: number;
  state: VideoUploadState;
  /** Set once storage has the file, so only the confirmation is left */
  videoId: string | null;
  errorMessage: string | null;
}

interface VideoUploadQueue {
  /** Oldest first, one per vehicle */
  entries: VideoUploadEntry[];
  add: (entry: VideoUploadEntry) => void;
  update: (vehicleId: string, changes: Partial<VideoUploadEntry>) => void;
  remove: (vehicleId: string) => void;
}

export const useVideoUploadStore = create<VideoUploadQueue>()(
  persist(
    (set) => ({
      entries: [],
      add: (entry) =>
        set((s) => ({
          entries: [...s.entries.filter((e) => e.vehicleId !== entry.vehicleId), entry],
        })),
      update: (vehicleId, changes) =>
        set((s) => ({
          entries: s.entries.map((e) => (e.vehicleId === vehicleId ? { ...e, ...changes } : e)),
        })),
      remove: (vehicleId) =>
        set((s) => ({ entries: s.entries.filter((e) => e.vehicleId !== vehicleId) })),
    }),
    { name: 'video-upload-queue', storage: zustandStorage },
  ),
);

interface VideoUploadActivity {
  /** 0-1, of the single active transfer */
  progress: number;
  lastUploaded: VehicleVideoData | null;
}

/** Separate from the queue: progress changes many times a second and must not be persisted */
export const useVideoUploadActivity = create<VideoUploadActivity>()(() => ({
  progress: 0,
  lastUploaded: null,
}));

export function useVideoUploadEntry(vehicleId: string | undefined): VideoUploadEntry | undefined {
  return useVideoUploadStore((s) => s.entries.find((e) => e.vehicleId === vehicleId));
}
