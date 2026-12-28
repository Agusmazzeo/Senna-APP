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

const POLL_MS = 5000;

export function useVehicleVideo(vehicleId: string | null) {
  const [video, setVideo] = useState<VehicleVideoData | null>(null);
  const [loading, setLoading] = useState(vehicleId != null);
  const [error, setError] = useState<string | null>(null);

  // silent: background poll, which must not show the spinner or surface errors
  const fetchVideo = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (!vehicleId) return;
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      setVideo(await apiFetch<VehicleVideoData>(`/api/v1/vehicles/${vehicleId}/video`));
    } catch (e: unknown) {
      if (e instanceof ApiError && e.status === 404) {
        setVideo(null);
      } else if (!silent) {
        setError((e instanceof Error ? e.message : null) ?? 'Error fetching video');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    fetchVideo();
  }, [fetchVideo]);

  useEffect(() => {
    if (video?.status !== 'processing') return;
    const timer = setInterval(() => { void fetchVideo({ silent: true }); }, POLL_MS);
    return () => clearInterval(timer);
  }, [video?.status, fetchVideo]);

  return { video, loading, error, refetch: fetchVideo };
}
