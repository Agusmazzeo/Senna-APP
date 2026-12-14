import type { Environment } from './types';
import { local } from './local';
import { development } from './development';

const configs: Record<string, Environment> = {
  local,
  development,
};

const appEnv = process.env.EXPO_PUBLIC_APP_ENV ?? 'local';

if (__DEV__) {
  console.log(`[Senna] Environment: ${appEnv}`);
}

export const Config: Environment = configs[appEnv] ?? local;
