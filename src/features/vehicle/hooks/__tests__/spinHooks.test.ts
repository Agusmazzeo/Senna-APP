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
