import { clampZoom, frameForDrag, loadOrder, nearestLoaded } from '../spinFrames';

describe('spinFrames', () => {
  it('loads every 8th frame first, then fills in, each once', () => {
    const order = loadOrder(64);
    expect(order.slice(0, 8)).toEqual([0, 8, 16, 24, 32, 40, 48, 56]);
    expect(order[8]).toBe(4);
    expect(new Set(order).size).toBe(64);
  });

  it('finds the nearest loaded frame, wrapping around', () => {
    expect(nearestLoaded(63, new Set([0, 32]), 64)).toBe(0);
    expect(nearestLoaded(30, new Set([0, 32]), 64)).toBe(32);
    expect(nearestLoaded(5, new Set(), 64)).toBeNull();
  });

  it('turns once per full-width drag and wraps both ways', () => {
    expect(frameForDrag(0, 180, 360, 64)).toBe(32);
    expect(frameForDrag(0, 360, 360, 64)).toBe(0);
    expect(frameForDrag(0, -90, 360, 64)).toBe(48);
    expect(frameForDrag(7, 100, 0, 64)).toBe(7);
  });
});

it('limits the zoom and keeps the picture covering its frame', () => {
  expect(clampZoom({ scale: 9, x: 999, y: -999 }, 200, 100)).toEqual({ scale: 3, x: 200, y: -100 });
  expect(clampZoom({ scale: 0.5, x: 40, y: 40 }, 200, 100)).toEqual({ scale: 1, x: 0, y: 0 });
});
