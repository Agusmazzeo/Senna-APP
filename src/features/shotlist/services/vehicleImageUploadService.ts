import { File, UploadTask, UploadType } from 'expo-file-system';
import { getSennaApiUrl } from '@shared/api/config';
import { useAuthStore } from '@store/authStore';
import { toFileUri } from '@shared/utils/fileUri';

type ImageType = 'exterior' | 'interior' | 'feature' | 'other';

const INTERIOR_SLUGS = new Set(['dashboard', 'odometer']);

function slugToImageType(slug: string): ImageType {
  if (INTERIOR_SLUGS.has(slug)) return 'interior';
  return 'exterior';
}

export async function uploadVehicleImage(
  vehicleID: string,
  slug: string,
  uri: string,
  shotlistItemID?: string,
): Promise<void> {
  const token = useAuthStore.getState().token;
  const url = `${getSennaApiUrl()}/api/v1/my/vehicles/${vehicleID}/images`;

  const task = new UploadTask(new File(toFileUri(uri)), url, {
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: 'image/jpeg',
    parameters: {
      image_type: slugToImageType(slug),
      display_order: '0',
      ...(shotlistItemID != null && { shotlist_item_id: shotlistItemID }),
    },
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    httpMethod: 'POST',
  });

  const result = await task.uploadAsync();

  if (result.status < 200 || result.status >= 300) {
    let body: unknown = null;
    try { body = JSON.parse(result.body); } catch {}
    throw Object.assign(new Error(`Upload failed: ${result.status}`), { status: result.status, body });
  }
}
