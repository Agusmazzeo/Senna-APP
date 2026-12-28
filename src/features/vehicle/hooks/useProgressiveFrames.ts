import { useEffect, useState } from 'react';
import { Image } from 'expo-image';
import { COARSE_STEP, loadOrder } from '../utils/spinFrames';

const PARALLEL = 4;

async function prefetch(url: string): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (await Image.prefetch(url, 'memory-disk').catch(() => false)) return true;
  }
  return false;
}

interface Progress { urls: string[]; loaded: ReadonlySet<number>; ready: boolean; done: boolean }

const EMPTY: ReadonlySet<number> = new Set();

/** Prefetches the frames coarse pass first, reporting which ones can be shown. */
export function useProgressiveFrames(urls: string[]) {
  const [progress, setProgress] = useState<Progress>({ urls, loaded: EMPTY, ready: false, done: false });

  useEffect(() => {
    let cancelled = false;
    const order = loadOrder(urls.length);
    const coarse = Math.ceil(urls.length / COARSE_STEP);
    const loaded = new Set<number>();
    let next = 0;
    let settled = 0;
    let coarseSettled = 0;

    async function worker() {
      while (!cancelled && next < order.length) {
        const position = next++;
        const index = order[position]!;
        const ok = await prefetch(urls[index]!);
        if (cancelled) return;
        if (ok) loaded.add(index);
        settled++;
        if (position < coarse) coarseSettled++;
        setProgress({
          urls, loaded: new Set(loaded), ready: coarseSettled === coarse, done: settled === order.length,
        });
      }
    }
    for (let i = 0; i < PARALLEL; i++) void worker();
    return () => { cancelled = true; };
  }, [urls]);

  // Ignore progress left over from a previous set of frames
  return progress.urls === urls ? progress : { urls, loaded: EMPTY, ready: false, done: false };
}
