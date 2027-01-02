import { File, UploadTask, UploadType } from 'expo-file-system';
import { apiFetch, ApiError } from '@shared/api/client';
import { toFileUri } from '@shared/utils/fileUri';
import type { SensorSample } from '@features/recording';
import type { VehicleVideoData } from '@features/vehicle/hooks/useVehicleVideo';
import { backgroundWait } from '../../../../modules/upload-keep-alive';
import { recordingFile } from './recordingFiles';

const CONTENT_TYPE = 'video/mp4';
// fetch has no timeout of its own, and a request that never ends would block the queue
const API_TIMEOUT_MS = 2 * 60 * 1000;

interface UploadTarget {
  video_id: string;
  upload_url: string;
  headers: Record<string, string>;
  expires_at: string;
}

const videoApi = (vehicleId: string) => `/api/v1/vehicles/${vehicleId}/video`;

/**
 * Sends a recording straight to storage: asks the API for a signed URL and PUTs the file
 * there (streamed from disk, never loaded into memory). Returns the id to confirm.
 */
export async function transferVideo(
  vehicleId: string,
  videoPath: string,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const file = recordingFile(videoPath);
  if (!file.size) {
    throw new MissingVideoFileError();
  }

  const target = await post<UploadTarget>(`${videoApi(vehicleId)}/upload-url`, signal, {
    content_type: CONTENT_TYPE,
    size_bytes: file.size,
  });

  // Only the signed headers: the storage URL must not receive the user's token
  const task = new UploadTask(file, target.upload_url, {
    uploadType: UploadType.BINARY_CONTENT,
    headers: target.headers,
    httpMethod: 'PUT',
    signal,
    onProgress: ({ bytesSent, totalBytes }) => {
      if (totalBytes > 0) onProgress(Math.min(1, bytesSent / totalBytes));
    },
  });
  const result = await task.uploadAsync();
  if (result.status < 200 || result.status >= 300) {
    throw new StorageError(result.status, result.body);
  }
  return target.video_id;
}

/** Tells the API the file is in storage. Safe to repeat with the same videoId. */
export async function completeVideo(
  vehicleId: string,
  videoId: string,
  sensorLogPath: string | null,
  durationSeconds: number,
  signal: AbortSignal,
): Promise<VehicleVideoData> {
  const sensorLog = sensorLogPath ? recordingFile(sensorLogPath) : null;
  const video = await post<VehicleVideoData | null>(`${videoApi(vehicleId)}/complete`, signal, {
    video_id: videoId,
    content_type: CONTENT_TYPE,
    gyroscope_data: sensorLog?.exists ? await sensorLog.text() : undefined,
    duration_seconds: durationSeconds,
  });
  // The recording is deleted after this, so a success without a readable answer is not enough
  if (video?.id !== videoId) throw new Error('Upload confirmation not understood');
  return video;
}

async function post<T>(path: string, signal: AbortSignal, body: object): Promise<T> {
  // The listener below does not fire for a cancel that already happened
  if (signal.aborted) throw new Error('Upload cancelled');
  const request = new AbortController();
  const abort = () => request.abort();
  signal.addEventListener('abort', abort);
  void backgroundWait(API_TIMEOUT_MS).then(abort);
  try {
    return await apiFetch<T>(path, {
      method: 'POST',
      body: JSON.stringify(body),
      signal: request.signal,
    });
  } finally {
    signal.removeEventListener('abort', abort);
  }
}

/**
 * Uploads a recording straight to storage: asks the API for a signed URL, PUTs the file
 * there (streamed from disk, never loaded into memory) and tells the API it is complete.
 */
export async function uploadVehicleVideo(
  vehicleId: string,
  videoPath: string,
  sensorLog: SensorSample[] | null,
  durationSeconds: number,
  onProgress?: (fraction: number) => void,
): Promise<{ id: string; cdn_url: string; status: string }> {
  const base = `/api/v1/vehicles/${vehicleId}/video`;
  const file = new File(toFileUri(videoPath));
  if (!file.size) {
    throw new MissingVideoFileError();
  }

  const target = await apiFetch<UploadTarget>(`${base}/upload-url`, {
    method: 'POST',
    body: JSON.stringify({ content_type: CONTENT_TYPE, size_bytes: file.size }),
  });

  // Only the signed headers: the storage URL must not receive the user's token
  const task = new UploadTask(file, target.upload_url, {
    uploadType: UploadType.BINARY_CONTENT,
    headers: target.headers,
    httpMethod: 'PUT',
    onProgress: ({ bytesSent, totalBytes }) => {
      if (totalBytes > 0) onProgress?.(Math.min(1, bytesSent / totalBytes));
    },
  });
  const result = await task.uploadAsync();
  if (result.status < 200 || result.status >= 300) {
    throw new ApiError(result.status, result.body);
  }

  const gyroscope =
    sensorLog && sensorLog.length > 0 ? JSON.stringify(sensorLog) : undefined;

  return apiFetch(`${base}/complete`, {
    method: 'POST',
    body: JSON.stringify({
      video_id: target.video_id,
      content_type: CONTENT_TYPE,
      gyroscope_data: gyroscope,
      duration_seconds: durationSeconds,
    }),
  });
}

export class MissingVideoFileError extends Error {
  constructor() {
    super('Video file missing or empty');
  }
}

/** Storage refused the file. Unlike an API error, a fresh URL can fix it. */
export class StorageError extends ApiError {}

/** Whether trying again by itself could work */
export function isTemporaryUploadError(error: unknown): boolean {
  if (error instanceof MissingVideoFileError) return false;
  if (error instanceof StorageError) return true;
  // Anything that is not an answer from the API is a connection problem
  return !(error instanceof ApiError) || error.status >= 500;
}

export function uploadErrorMessage(error: unknown): string {
  if (error instanceof MissingVideoFileError) {
    return 'No se encontró el video en el teléfono. Graba de nuevo.';
  }
  const status =
    error instanceof ApiError && !(error instanceof StorageError) ? error.status : undefined;
  if (status === 401) return 'Tu sesión venció. Cierra sesión, vuelve a entrar y toca Reintentar.';
  if (status === 413) return 'El video supera el límite de 500 MB. Graba uno más corto.';
  if (status === 403) return 'No tienes permiso para subir videos a este vehículo.';
  if (status === 404) return 'No se encontró el vehículo.';
  if (status === 409) {
    return 'Este vehículo ya tiene un video. Elimínalo y toca Reintentar para subir tu grabación.';
  }
  return 'Error al subir. Intenta de nuevo.';
}
