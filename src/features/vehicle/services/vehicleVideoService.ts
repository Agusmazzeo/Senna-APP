import { apiFetch, ApiError } from '@shared/api/client';

const RETRY_AFTER_MS = 30 * 60 * 1000;

const videoPath = (vehicleId: string) => `/api/v1/vehicles/${vehicleId}/video`;

/** The API answers 202 even if the job could not be dispatched yet; it retries on its own. */
export async function submitVideo(vehicleId: string): Promise<void> {
  await apiFetch(`${videoPath(vehicleId)}/submit`, { method: 'POST' });
}

/** Cancels the running job and reopens the video. */
export async function resetVideo(vehicleId: string): Promise<void> {
  await apiFetch(`${videoPath(vehicleId)}/reset`, { method: 'POST' });
}

export async function deleteVideo(vehicleId: string): Promise<void> {
  await apiFetch(videoPath(vehicleId), { method: 'DELETE' });
}

/** Retrying starts a new GPU job, so it is offered only when this one looks stuck. */
export function canRetryProcessing(updatedAt: string, now = Date.now()): boolean {
  return now - Date.parse(updatedAt) >= RETRY_AFTER_MS;
}

export function videoActionErrorMessage(error: unknown, fallback: string): string {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 403) return 'No tienes permiso para gestionar el video de este vehículo.';
  if (status === 404) return 'El video ya no existe.';
  return fallback;
}
