import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { storage } from '@shared/native-config/storage';
import { Config } from '../../environments';

const mmkvStorage = {
  getItem: (name: string) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  setItem: (name: string, value: string) => {
    storage.set(name, value);
  },
  removeItem: (name: string) => {
    storage.delete(name);
  },
};

interface ApiConfigState {
  sennaApiUrl: string;
  catalogApiUrl: string;
  setSennaApiUrl: (url: string) => void;
  setCatalogApiUrl: (url: string) => void;
  resetToDefaults: () => void;
}

const DEFAULT_SENNA_API_URL = Config.apiBaseUrl;
const DEFAULT_CATALOG_API_URL = Config.catalogBaseUrl;

export const useApiConfigStore = create<ApiConfigState>()(
  persist(
    (set) => ({
      sennaApiUrl: DEFAULT_SENNA_API_URL,
      catalogApiUrl: DEFAULT_CATALOG_API_URL,
      setSennaApiUrl: (url: string) => set({ sennaApiUrl: url }),
      setCatalogApiUrl: (url: string) => set({ catalogApiUrl: url }),
      resetToDefaults: () =>
        set({
          sennaApiUrl: DEFAULT_SENNA_API_URL,
          catalogApiUrl: DEFAULT_CATALOG_API_URL,
        }),
    }),
    {
      name: 'api-config-v6',
      storage: createJSONStorage(() => mmkvStorage),
    },
  ),
);
