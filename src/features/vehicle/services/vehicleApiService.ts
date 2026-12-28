import { apiFetch } from '@shared/api';
import { apiUpload } from '@shared/api/apiUpload';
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

export async function uploadHeroImage(vehicleId: string, uri: string, contentType: string): Promise<VehicleImage> {
  const form = new FormData();
  form.append('image_type', 'exterior');
  form.append('file', { uri, name: 'hero.jpg', type: contentType } as unknown as Blob);
  return apiUpload<VehicleImage>(`/api/v1/my/vehicles/${vehicleId}/images`, form);
}

export async function setImagePrimary(vehicleId: string, imageId: string): Promise<void> {
  await apiFetch(`/api/v1/my/vehicles/${vehicleId}/images/${imageId}/primary`, { method: 'PUT' });
}
