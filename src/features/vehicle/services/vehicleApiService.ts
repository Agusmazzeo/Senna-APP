import { apiFetch } from '@shared/api';
import type { VehicleDraft, ApiVehicle } from '../types';

export async function createVehicle(draft: VehicleDraft): Promise<ApiVehicle> {
  return apiFetch<ApiVehicle>('/api/v1/my/vehicles', {
    method: 'POST',
    body: JSON.stringify({
      make: draft.make ?? '',
      model: draft.model ?? '',
      trim: draft.trim ?? '',
      year: draft.year ?? 0,
      plate: draft.licensePlate ?? '',
      vin: draft.chassisNumber ?? '',
      exterior_color: draft.color ?? '',
      odometer: draft.odometer ?? 0,
    }),
  });
}

export async function listMyVehicles(): Promise<ApiVehicle[]> {
  return apiFetch<ApiVehicle[]>('/api/v1/my/vehicles');
}
