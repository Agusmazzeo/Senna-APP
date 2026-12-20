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

if (__DEV__) {
  console.log(`[Senna] Environment: ${appEnv}`);
}

export const Config: Environment = configs[appEnv] ?? local;
