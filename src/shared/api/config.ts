import { useApiConfigStore } from '@store/apiConfigStore';

/** @deprecated Use getSennaApiUrl() — the constant does not update when settings change */
export const API_BASE_URL = 'http://localhost:8080';

export function getSennaApiUrl(): string {
  return useApiConfigStore.getState().sennaApiUrl;
}
