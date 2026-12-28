import { useState, useEffect, useCallback } from 'react';
import { apiFetch, ApiError } from '@shared/api/client';

export interface VehicleVideoData {
  id: string;
  vehicle_id: string;
  cdn_url: string;
  content_type: string;
  size_bytes: number;
  original_filename: string;
  duration_seconds: number | null;
  gyroscope_data: unknown | null;
  status: 'uploaded' | 'processing' | 'processed' | 'failed';
  created_at: string;
  updated_at: string;
}

export function useVehicleVideo(vehicleId: string | null) {
  const [video, setVideo] = useState<VehicleVideoData | null>(null);
  const [loading, setLoading] = useState(vehicleId != null);
  const [error, setError] = useState<string | null>(null);

  const fetchVideo = useCallback(async () => {
    if (!vehicleId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<VehicleVideoData>(
        `/api/v1/vehicles/${vehicleId}/video`,
      );
      setVideo(data);
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 404) {
        setVideo(null);
      } else {
        setError((e instanceof Error ? e.message : null) ?? 'Error fetching video');
      }
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    fetchVideo();
  }, [fetchVideo]);

  return { video, loading, error, refetch: fetchVideo };
}
