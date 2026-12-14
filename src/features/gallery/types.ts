import type { VehicleAngle } from '@features/vehicle-guides';

export interface VehiclePhoto {
  id: string;
  angle: VehicleAngle;
  localUri: string;
  thumbnailUri?: string;
  width: number;
  height: number;
  capturedAt: number;
  sessionId: string;
}

export interface PhotoSession {
  id: string;
  vehicleId?: string;
  createdAt: number;
  photos: VehiclePhoto[];
  isComplete: boolean;
}
