import { createJSONStorage } from 'zustand/middleware';
import { storage } from './storage';

/** MMKV as the backing storage of a persisted zustand store */
export const zustandStorage = createJSONStorage(() => ({
  getItem: (name: string) => storage.getString(name) ?? null,
  setItem: (name: string, value: string) => storage.set(name, value),
  removeItem: (name: string) => storage.delete(name),
}));
