import { File, UploadTask, UploadType } from 'expo-file-system';
import { apiFetch, ApiError } from '@shared/api/client';
import { toFileUri } from '@shared/utils/fileUri';
import type { SensorSample } from '@features/recording';

const CONTENT_TYPE = 'video/mp4';

interface UploadTarget {
  video_id: string;
  upload_url: string;
  headers: Record<string, string>;
  expires_at: string;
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

export function uploadErrorMessage(error: unknown): string {
  if (error instanceof MissingVideoFileError) {
    return 'No se encontró el video en el teléfono. Graba de nuevo.';
  }
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 413) return 'El video supera el límite de 500 MB. Graba uno más corto.';
  if (status === 403) return 'No tienes permiso para subir videos a este vehículo.';
  if (status === 404) return 'No se encontró el vehículo.';
  return 'Error al subir. Intenta de nuevo.';
}
