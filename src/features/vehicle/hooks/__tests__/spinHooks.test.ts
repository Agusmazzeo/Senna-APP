import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useVehicleVideo } from '../useVehicleVideo';
import { useVehicle360Frames } from '../useVehicle360Frames';
import { useProgressiveFrames } from '../useProgressiveFrames';

jest.mock('@shared/api/client', () => ({ apiFetch: jest.fn(), ApiError: class extends Error {} }));
jest.mock('expo-image', () => ({ Image: { prefetch: jest.fn() } }));

const { apiFetch } = require('@shared/api/client') as { apiFetch: jest.Mock };
const { Image } = require('expo-image') as { Image: { prefetch: jest.Mock } };

beforeEach(() => { apiFetch.mockReset(); Image.prefetch.mockReset(); });

it('polls while processing and stops once processed', async () => {
  jest.useFakeTimers();
  apiFetch.mockResolvedValueOnce({ status: 'processing' }).mockResolvedValue({ status: 'processed' });
  const { result } = renderHook(() => useVehicleVideo('v-1'));
  await act(async () => { await jest.advanceTimersByTimeAsync(0); });
  await act(async () => { await jest.advanceTimersByTimeAsync(5000); });
  expect(result.current.video?.status).toBe('processed');
  await act(async () => { await jest.advanceTimersByTimeAsync(15000); });
  expect(apiFetch).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});

it('returns frame URLs sorted by order, only when enabled', async () => {
  apiFetch.mockResolvedValue([{ url: 'b', order: 2 }, { url: 'a', order: 1 }]);
  const off = renderHook(() => useVehicle360Frames('v-1', false));
  expect(off.result.current).toEqual([]);
  expect(apiFetch).not.toHaveBeenCalled();
  const on = renderHook(() => useVehicle360Frames('v-1', true));
  await waitFor(() => expect(on.result.current).toEqual(['a', 'b']));
});

it('retries a failed frame once, then skips it', async () => {
  Image.prefetch.mockImplementation((url: string) => Promise.resolve(url !== 'bad'));
  const urls = ['ok', 'bad'];
  const { result } = renderHook(() => useProgressiveFrames(urls));
  await waitFor(() => expect(result.current.done).toBe(true));
  expect([...result.current.loaded]).toEqual([0]);
  expect(Image.prefetch.mock.calls.filter(([u]) => u === 'bad')).toHaveLength(2);
});

const deferred = () => {
  let resolve!: (value: unknown) => void;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};
const tick = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

describe('request ordering and retries', () => {
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { jest.useRealTimers(); });

  it('ignores a poll response that arrives after a newer request', async () => {
    const poll = deferred();
    apiFetch
      .mockResolvedValueOnce({ status: 'processing' })
      .mockReturnValueOnce(poll.promise)
      .mockResolvedValue({ status: 'uploaded' });
    const { result } = renderHook(() => useVehicleVideo('v-1'));
    await tick(0);
    await tick(5000);
    await act(async () => { await result.current.refetch(); });
    await act(async () => { poll.resolve({ status: 'processing' }); });
    expect(result.current.video?.status).toBe('uploaded');
  });

  it('does not supersede a slow poll with the next tick', async () => {
    const poll = deferred();
    apiFetch
      .mockResolvedValueOnce({ status: 'processing' })
      .mockReturnValueOnce(poll.promise)
      .mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useVehicleVideo('v-1'));
    await tick(0);
    await tick(12000);
    await act(async () => { poll.resolve({ status: 'processed' }); });
    expect(result.current.video?.status).toBe('processed');
  });

  it('clears loading when a poll replaces a hung fetch', async () => {
    apiFetch
      .mockResolvedValueOnce({ status: 'processing' })
      .mockReturnValueOnce(new Promise(() => {}))
      .mockResolvedValue({ status: 'processing' });
    const { result } = renderHook(() => useVehicleVideo('v-1'));
    await tick(0);
    act(() => { void result.current.refetch(); });
    expect(result.current.loading).toBe(true);
    await tick(35000);
    expect(result.current.loading).toBe(false);
  });

  it('retries a failed frames request', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    apiFetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([{ url: 'a', order: 1 }]);
    const { result } = renderHook(() => useVehicle360Frames('v-1', true));
    await tick(2000);
    expect(result.current).toEqual(['a']);
  });

  it('gives up after a few retries, and stops retrying on unmount', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    apiFetch.mockRejectedValue(new Error('offline'));
    renderHook(() => useVehicle360Frames('v-1', true));
    await tick(60000);
    expect(apiFetch).toHaveBeenCalledTimes(4);
    apiFetch.mockClear();
    const { unmount } = renderHook(() => useVehicle360Frames('v-1', true));
    await tick(0);
    unmount();
    await tick(60000);
    expect(apiFetch).toHaveBeenCalledTimes(1);
  });
});
