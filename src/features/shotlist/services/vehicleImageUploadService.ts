import { apiUpload } from '@shared/api';

export async function uploadVehicleImage(
  vehicleID: string,
  slug: string,
  uri: string,
): Promise<void> {
  const formData = new FormData();

  formData.append('file', {
    uri,
    type: 'image/jpeg',
    name: `${slug}.jpg`,
  } as unknown as Blob);

  formData.append('image_type', slug);
  formData.append('display_order', '0');

  await apiUpload(`/api/v1/my/vehicles/${vehicleID}/images`, formData);
}
