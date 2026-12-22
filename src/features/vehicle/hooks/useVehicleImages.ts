import { useEffect, useState, useCallback } from 'react';
import { getVehicleImages } from '../services/vehicleApiService';
import type { VehicleImage } from '../types';

export function useVehicleImages(vehicleID: string | null) {
  const [images, setImages] = useState<VehicleImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!vehicleID) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    getVehicleImages(vehicleID)
      .then((imgs) => { if (!cancelled) { setImages(imgs); setLoading(false); } })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setLoading(false);
        }
      });
    return () => { cancelled = true; };
  }, [vehicleID, tick]);

  const refetch = useCallback(() => setTick((t) => t + 1), []);

  return { images, loading, error, refetch };
}
