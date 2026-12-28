import { useEffect, useState } from 'react';
import { apiFetch } from '@shared/api/client';

const NONE: string[] = [];

/** Frame URLs of a vehicle's 360 view, in spin order. Empty when there are none. */
export function useVehicle360Frames(vehicleId: string | null, enabled: boolean): string[] {
  const [urls, setUrls] = useState<string[]>(NONE);

  useEffect(() => {
    setUrls(NONE);
    if (!vehicleId || !enabled) return;
    let cancelled = false;
    apiFetch<{ url: string; order: number }[]>(`/api/v1/vehicles/${vehicleId}/360-frames`)
      .then((frames) => {
        if (!cancelled) setUrls([...frames].sort((a, b) => a.order - b.order).map((f) => f.url));
      })
      .catch((e: unknown) => console.warn('360 frames fetch failed:', e));
    return () => { cancelled = true; };
  }, [vehicleId, enabled]);

  return urls;
}
