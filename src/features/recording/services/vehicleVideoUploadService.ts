import { File, UploadTask, UploadType } from 'expo-file-system';
import { getSennaApiUrl } from '@shared/api/config';
import { useAuthStore } from '@store/authStore';
import { toFileUri } from '@shared/utils/fileUri';
import type { SensorSample } from '@features/recording';

export async function uploadVehicleVideo(
  vehicleId: string,
  videoPath: string,
  sensorLog: SensorSample[] | null,
  durationSeconds: number,
): Promise<{ id: string; cdn_url: string; status: string }> {
  const token = useAuthStore.getState().token;
  const url = `${getSennaApiUrl()}/api/v1/my/vehicles/${vehicleId}/video`;

  const parameters: Record<string, string> = {
    duration_seconds: String(durationSeconds),
  };

  if (sensorLog && sensorLog.length > 0) {
    parameters.gyroscope_data = JSON.stringify(sensorLog);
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
