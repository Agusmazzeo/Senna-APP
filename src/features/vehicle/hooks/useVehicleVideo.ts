import { useState, useEffect, useCallback, useRef } from 'react';
import { apiFetch, ApiError } from '@shared/api/client';
import { useVideoUploadActivity } from '@store/videoUploadStore';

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
// A request still pending after this long no longer holds back polling (fetch has no timeout)
const STALLED_MS = 30000;

export function useVehicleVideo(vehicleId: string | null) {
  const [video, setVideo] = useState<VehicleVideoData | null>(null);
  const [loading, setLoading] = useState(vehicleId != null);
  const [error, setError] = useState<string | null>(null);
  // Only the most recently started request may update state
  const latest = useRef(0);
  const pendingSince = useRef<number | null>(null);

  // silent: background poll, which must not show the spinner or surface errors
  const fetchVideo = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    if (!vehicleId) return;
    const request = ++latest.current;
    pendingSince.current = Date.now();
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const data = await apiFetch<VehicleVideoData>(`/api/v1/vehicles/${vehicleId}/video`);
      if (request === latest.current) setVideo(data);
    } catch (e: unknown) {
      if (request !== latest.current) return;
      if (e instanceof ApiError && e.status === 404) {
        setVideo(null);
      } else if (!silent) {
        setError((e instanceof Error ? e.message : null) ?? 'Error fetching video');
      }
    } finally {
      // A silent poll may have superseded a visible fetch, so any latest request clears loading
      if (request === latest.current) {
        pendingSince.current = null;
        setLoading(false);
      }
    }
  }, [vehicleId]);

  useEffect(() => {
    fetchVideo();
  }, [fetchVideo]);

  // An upload that finishes in background answers with the new video
  useEffect(() => useVideoUploadActivity.subscribe(({ lastUploaded }, previous) => {
    if (lastUploaded === previous.lastUploaded || lastUploaded?.vehicle_id !== vehicleId) return;
    // A request still pending predates the upload
    latest.current++;
    pendingSince.current = null;
    setLoading(false);
    setVideo(lastUploaded);
  }), [vehicleId]);

  // For an accepted submit, so the screen does not depend on the next request succeeding
  const markProcessing = useCallback(() => {
    // A request still pending predates the submit
    latest.current++;
    pendingSince.current = null;
    setVideo((v) => v && { ...v, status: 'processing', updated_at: new Date().toISOString() });
  }, []);

  useEffect(() => {
    if (video?.status !== 'processing') return;
    const timer = setInterval(() => {
      // Starting a poll over a pending request would discard its response
      const since = pendingSince.current;
      if (since != null && Date.now() - since < STALLED_MS) return;
      void fetchVideo({ silent: true });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [video?.status, fetchVideo]);

  return { video, loading, error, refetch: fetchVideo, markProcessing };
}
