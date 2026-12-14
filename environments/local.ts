import type { Environment } from './types';

export const local: Environment = {
  name: 'local',
  apiBaseUrl: 'http://localhost:3000',
  catalogBaseUrl: 'http://localhost:3001/graphql',
};
