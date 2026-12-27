import { create } from 'zustand';
import type { VehicleDraft, SavedVehicle } from '@features/vehicle/types';
import { storage } from '@shared/native-config/storage';
import { listMyVehicles } from '@features/vehicle/services/vehicleApiService';
import { toSavedVehicle } from '@features/vehicle/types';

const STORAGE_KEY = 'saved_vehicles';

function loadVehicles(): SavedVehicle[] {
  try {
    const raw = storage.getString(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as SavedVehicle[];
  } catch {
    return [];
  }
}

interface VehicleState {
  draft: VehicleDraft;
  savedVehicles: SavedVehicle[];
  setDraft: (fields: VehicleDraft) => void;
  clearDraft: () => void;
  removeCatalogConfig: () => void;
  addVehicle: (vehicle: SavedVehicle) => void;
  removeVehicle: (id: string) => void;
  isFetching: boolean;
  fetchError: string | null;
  fetchFromApi: () => Promise<void>;
}

export const useVehicleStore = create<VehicleState>()((set) => ({
  draft: {},
  savedVehicles: loadVehicles(),
  setDraft: (fields) => set((s) => ({ draft: { ...s.draft, ...fields } })),
  clearDraft: () => set({ draft: {} }),
  removeCatalogConfig: () =>
    set((s) => {
      const { catalogConfig: _removed, ...rest } = s.draft;
      return { draft: rest };
    }),
  addVehicle: (vehicle) =>
    set((s) => {
      const next = [vehicle, ...s.savedVehicles];
      storage.set(STORAGE_KEY, JSON.stringify(next));
      return { savedVehicles: next };
    }),
  removeVehicle: (id) =>
    set((s) => {
      const next = s.savedVehicles.filter((v) => v.id !== id);
      storage.set(STORAGE_KEY, JSON.stringify(next));
      return { savedVehicles: next };
    }),
  isFetching: false,
  fetchError: null,
  fetchFromApi: async () => {
    set({ isFetching: true, fetchError: null });
    try {
      const apiVehicles = await listMyVehicles();
      const mapped = apiVehicles.map(toSavedVehicle);
      storage.set(STORAGE_KEY, JSON.stringify(mapped));
      set({ savedVehicles: mapped, isFetching: false });
    } catch {
      set({ isFetching: false, fetchError: 'No se pudieron cargar los vehículos.' });
    }
  },
}));
