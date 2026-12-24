import { File, UploadTask, UploadType } from 'expo-file-system';
import * as FileSystem from 'expo-file-system';
import { getSennaApiUrl } from '@shared/api/config';
import { useAuthStore } from '@store/authStore';
import { toFileUri } from '@shared/utils/fileUri';

/**
 * Upload a 360 video recording to the Senna API.
 *
 * @param vehicleId  - UUID of the vehicle
 * @param videoPath  - Local file path of the .mp4 video
 * @param sidecarPath - Local file path of the metadata JSON sidecar
 * @param durationSeconds - Video duration
 */
export async function uploadVehicleVideo(
  vehicleId: string,
  videoPath: string,
  sidecarPath: string | null,
  durationSeconds: number,
): Promise<{ id: string; cdn_url: string; status: string }> {
  const token = useAuthStore.getState().token;
  const url = `${getSennaApiUrl()}/api/v1/my/vehicles/${vehicleId}/video`;

  // Read sidecar metadata if available
  let gyroscopeDataStr: string | undefined;
  if (sidecarPath) {
    try {
      const sidecarUri = toFileUri(sidecarPath);
      const content = await FileSystem.readAsStringAsync(sidecarUri);
      gyroscopeDataStr = content;
    } catch (e) {
      console.warn('[vehicleVideoUploadService] Failed to read sidecar:', e);
    }
  }

  const parameters: Record<string, string> = {
    duration_seconds: String(durationSeconds),
  };

  if (gyroscopeDataStr) {
    parameters.gyroscope_data = gyroscopeDataStr;
  }

  const task = new UploadTask(new File(toFileUri(videoPath)), url, {
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: 'video/mp4',
    parameters,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    httpMethod: 'POST',
  });

  const result = await task.uploadAsync();

  if (result.status < 200 || result.status >= 300) {
    let body: unknown = null;
    try {
      body = JSON.parse(result.body);
    } catch {}
    throw Object.assign(new Error(`Video upload failed: ${result.status}`), {
      status: result.status,
      body,
    });
  }

  try {
    return JSON.parse(result.body);
  } catch {
    return { id: '', cdn_url: '', status: 'uploaded' };
  }
}
