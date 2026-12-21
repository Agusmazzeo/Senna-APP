import type { Environment } from './types';
import { local } from './local';
import { localDevCatalog } from './local-dev-catalog';
import { development } from './development';

const configs: Record<string, Environment> = {
  local,
  'local-dev-catalog': localDevCatalog,
  development,
};

const appEnv = process.env.EXPO_PUBLIC_APP_ENV ?? 'local';

export const Config: Environment = configs[appEnv] ?? local;

if (__DEV__) {
  console.log(`[ENV] EXPO_PUBLIC_APP_ENV="${appEnv}"`);
  console.log(`[ENV] resolved name="${Config.name}" apiBaseUrl="${Config.apiBaseUrl}" catalogBaseUrl="${Config.catalogBaseUrl}"`);
  console.log(`[ENV] known keys in bundle: ${Object.keys(configs).join(', ')}`);
}
