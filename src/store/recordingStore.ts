import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';
import type { RecordingStatus, SavedRecording, SensorSample } from '@features/recording';

const mmkvStorage = {
  getItem: (name: string) => storage.getString(name) ?? null,
  setItem: (name: string, value: string) => storage.set(name, value),
  removeItem: (name: string) => storage.delete(name),
};

interface RecordingState {
  status: RecordingStatus;
  recordingStartedAt: number | null;
  currentVehicleDetectionConfidence: number;
  currentLateralFitScore: number;
  latestSensorSample: SensorSample | null;
  savedRecordings: SavedRecording[];
  latestVideoPath: string | null;
  countdownValue: number | null;

  setStatus: (status: RecordingStatus) => void;
  setRecordingStartedAt: (ts: number | null) => void;
  setDetectionConfidence: (confidence: number) => void;
  setLateralFitScore: (score: number) => void;
  setLatestSensor: (sample: SensorSample) => void;
  addSavedRecording: (recording: SavedRecording) => void;
  setLatestVideoPath: (path: string | null) => void;
  setSavedRecordings: (recordings: SavedRecording[]) => void;
  deleteRecording: (id: string) => void;
  setCountdownValue: (v: number | null) => void;
}

export const useRecordingStore = create<RecordingState>()(
  persist(
    (set) => ({
      status: 'idle',
      recordingStartedAt: null,
      currentVehicleDetectionConfidence: 0,
      currentLateralFitScore: 0,
      latestSensorSample: null,
      savedRecordings: [],
      latestVideoPath: null,
      countdownValue: null,

      setStatus: (status) => set({ status }),
      setRecordingStartedAt: (ts) => set({ recordingStartedAt: ts }),
      setDetectionConfidence: (confidence) =>
        set({ currentVehicleDetectionConfidence: confidence }),
      setLateralFitScore: (score) => set({ currentLateralFitScore: score }),
      setLatestSensor: (sample) => set({ latestSensorSample: sample }),
      addSavedRecording: (recording) =>
        set((state) => ({ savedRecordings: [recording, ...state.savedRecordings] })),
      setLatestVideoPath: (path) => set({ latestVideoPath: path }),
      setSavedRecordings: (recordings) => set({ savedRecordings: recordings }),
      deleteRecording: (id) =>
        set((state) => ({
          savedRecordings: state.savedRecordings.filter((r) => r.id !== id),
        })),
      setCountdownValue: (v) => set({ countdownValue: v }),
    }),
    {
      name: 'recording-store',
      storage: createJSONStorage(() => mmkvStorage),
      // Only persist the recordings list — runtime state resets on app launch.
      // Strip sensorLog from each recording: it's large in-memory data, not needed after upload.
      partialize: (state) => ({
        savedRecordings: state.savedRecordings.map(({ sensorLog: _sl, ...r }) => r),
      }),
    },
  ),
);
