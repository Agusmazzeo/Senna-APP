import { create } from 'zustand';
import { Config } from '../../environments';

interface ApiConfigState {
  sennaApiUrl: string;
  catalogApiUrl: string;
  setSennaApiUrl: (url: string) => void;
  setCatalogApiUrl: (url: string) => void;
  resetToDefaults: () => void;
}

const DEFAULT_SENNA_API_URL = Config.apiBaseUrl;
const DEFAULT_CATALOG_API_URL = Config.catalogBaseUrl;

if (__DEV__) {
  console.log(`[ApiConfigStore] init sennaApiUrl="${DEFAULT_SENNA_API_URL}" catalogApiUrl="${DEFAULT_CATALOG_API_URL}"`);
}

export const useApiConfigStore = create<ApiConfigState>()((set) => ({
  sennaApiUrl: DEFAULT_SENNA_API_URL,
  catalogApiUrl: DEFAULT_CATALOG_API_URL,
  setSennaApiUrl: (url: string) => set({ sennaApiUrl: url }),
  setCatalogApiUrl: (url: string) => set({ catalogApiUrl: url }),
  resetToDefaults: () =>
    set({
      sennaApiUrl: DEFAULT_SENNA_API_URL,
      catalogApiUrl: DEFAULT_CATALOG_API_URL,
    }),
}));
