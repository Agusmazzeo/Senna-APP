/** First pass loads one frame in this many; dragging is enabled once it is done. */
export const COARSE_STEP = 8;

export function loadOrder(count: number): number[] {
  const order = new Set<number>();
  for (let step = COARSE_STEP; step >= 1; step /= 2) {
    for (let i = 0; i < count; i += step) order.add(i);
  }
  return [...order];
}

export function nearestLoaded(target: number, loaded: ReadonlySet<number>, count: number): number | null {
  for (let d = 0; d <= count / 2; d++) {
    const before = (target - d + count) % count;
    if (loaded.has(before)) return before;
    const after = (target + d) % count;
    if (loaded.has(after)) return after;
  }
  return null;
}

export function frameForDrag(start: number, dx: number, width: number, count: number): number {
  if (width <= 0) return start;
  const moved = start + Math.round((dx / width) * count);
  return ((moved % count) + count) % count;
}
