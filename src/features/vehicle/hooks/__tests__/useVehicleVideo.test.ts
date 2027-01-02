import { act, renderHook } from '@testing-library/react-native';
import { apiFetch } from '@shared/api/client';
import { useVideoUploadActivity } from '@store/videoUploadStore';
import { useVehicleVideo } from '../useVehicleVideo';

jest.mock('@shared/api/client', () => ({ apiFetch: jest.fn(), ApiError: class extends Error {} }));

const fetchMock = apiFetch as jest.Mock;
const uploaded = { id: 'v1', status: 'uploaded', updated_at: '2020-01-01T00:00:00Z' };

it('shows processing at once and ignores a response requested before the submit', async () => {
  fetchMock.mockResolvedValueOnce(uploaded);
  const { result, unmount } = renderHook(() => useVehicleVideo('car'));
  await act(async () => {});

  let resolveStale: (v: unknown) => void = () => {};
  fetchMock.mockReturnValueOnce(new Promise((resolve) => { resolveStale = resolve; }));
  act(() => { void result.current.refetch({ silent: true }); });
  act(() => { result.current.markProcessing(); });
  await act(async () => { resolveStale(uploaded); });

  expect(result.current.video?.status).toBe('processing');
  expect(result.current.video?.updated_at).not.toBe(uploaded.updated_at);
  unmount();
});

it('shows a video that finished uploading in background, only for its vehicle', async () => {
  fetchMock.mockResolvedValueOnce(null);
  const { result, unmount } = renderHook(() => useVehicleVideo('car'));
  await act(async () => {});

  const video = { ...uploaded, vehicle_id: 'other' } as never;
  act(() => useVideoUploadActivity.setState({ lastUploaded: video }));
  expect(result.current.video).toBeNull();

  const mine = { ...uploaded, vehicle_id: 'car' } as never;
  act(() => useVideoUploadActivity.setState({ lastUploaded: mine }));
  expect(result.current.video).toBe(mine);
  unmount();
});
