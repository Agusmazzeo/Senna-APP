import { getSennaApiUrl } from './config';
import { useAuthStore } from '@store/authStore';
import { ApiError } from './client';

export async function apiUpload<T = unknown>(
  path: string,
  formData: FormData,
): Promise<T> {
  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${getSennaApiUrl()}${path}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(response.status, body);
  }

  return body as T;
}
