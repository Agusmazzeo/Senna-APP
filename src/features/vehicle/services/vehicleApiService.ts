import { File, UploadTask, UploadType } from 'expo-file-system';
import { apiFetch, ApiError } from '@shared/api';
import { getSennaApiUrl } from '@shared/api/config';
import { useAuthStore } from '@store/authStore';
import { toFileUri } from '@shared/utils/fileUri';
import type { VehicleDraft, ApiVehicle, VehicleImage } from '../types';

export async function createVehicle(draft: VehicleDraft): Promise<ApiVehicle> {
  const body: Record<string, unknown> = {
    make: draft.make ?? '',
    model: draft.model ?? '',
    trim: draft.trim ?? '',
    year: draft.year ?? 0,
    plate: draft.licensePlate ?? '',
    vin: draft.chassisNumber ?? '',
    exterior_color: draft.color ?? '',
    odometer: draft.odometer ?? 0,
  };

  if (draft.catalogConfig) {
    body.catalog_config = {
      id: draft.catalogConfig.id,
      source_code: draft.catalogConfig.sourceCode,
      source: draft.catalogConfig.source,
      country: draft.catalogConfig.country,
      description: draft.catalogConfig.description,
      features: draft.catalogConfig.features,
      powertrain: draft.catalogConfig.powertrain,
      body: draft.catalogConfig.body,
      chassis: draft.catalogConfig.chassis,
      performance: draft.catalogConfig.performance,
      manufacturing: draft.catalogConfig.manufacturing,
    };
  }

  return apiFetch<ApiVehicle>('/api/v1/my/vehicles', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function listMyVehicles(): Promise<ApiVehicle[]> {
  return apiFetch<ApiVehicle[]>('/api/v1/my/vehicles');
}

export async function getVehicle(id: string): Promise<ApiVehicle> {
  return apiFetch<ApiVehicle>(`/api/v1/my/vehicles/${id}`);
}

export async function getVehicleImages(vehicleID: string): Promise<VehicleImage[]> {
  return apiFetch<VehicleImage[]>(`/api/v1/vehicles/${vehicleID}/images`);
}

export async function deleteVehicle(id: string): Promise<void> {
  await apiFetch(`/api/v1/my/vehicles/${id}`, { method: 'DELETE' });
}

// Uses UploadTask: Expo's fetch rejects React Native's { uri } FormData parts
export async function uploadHeroImage(vehicleId: string, uri: string, contentType: string): Promise<VehicleImage> {
  const token = useAuthStore.getState().token;
  const url = `${getSennaApiUrl()}/api/v1/my/vehicles/${vehicleId}/images`;

  const task = new UploadTask(new File(toFileUri(uri)), url, {
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: contentType,
    parameters: { image_type: 'exterior' },
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    httpMethod: 'POST',
  });

  const result = await task.uploadAsync();
  let body: unknown = null;
  try { body = JSON.parse(result.body); } catch {}

  if (result.status < 200 || result.status >= 300) {
    throw new ApiError(result.status, body);
  }
  return body as VehicleImage;
}

export async function setImagePrimary(vehicleId: string, imageId: string): Promise<void> {
  await apiFetch(`/api/v1/my/vehicles/${vehicleId}/images/${imageId}/primary`, { method: 'PUT' });
}
