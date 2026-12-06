import { apiFetch } from '@shared/api';
import type { Shotlist } from '../types';

export async function fetchDefaultShotlist(): Promise<Shotlist> {
  return apiFetch<Shotlist>('/api/v1/shotlists/default');
}
