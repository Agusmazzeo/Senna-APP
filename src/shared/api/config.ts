import { useApiConfigStore } from '@store/apiConfigStore';
import { Config } from '../../../environments';

/** @deprecated Use getSennaApiUrl() — the constant does not update when settings change */
export const API_BASE_URL = Config.apiBaseUrl;

export function getSennaApiUrl(): string {
  return useApiConfigStore.getState().sennaApiUrl;
}
