import { useState, useEffect } from 'react';
import { fetchDefaultShotlist } from '../services/shotlistService';
import type { Shotlist } from '../types';

export function useShotlist() {
  const [shotlist, setShotlist] = useState<Shotlist | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchDefaultShotlist()
      .then((data) => {
        if (!cancelled) {
          setShotlist(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
          console.error('[Shotlist] fetchDefaultShotlist failed:', err);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return { shotlist, loading, error };
}
