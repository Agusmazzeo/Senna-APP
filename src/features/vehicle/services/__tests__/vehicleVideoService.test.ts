import {
  submitVideo, resetVideo, deleteVideo, canRetryProcessing, videoActionErrorMessage,
} from '../vehicleVideoService';

jest.mock('@shared/api/client', () => ({
  apiFetch: jest.fn(),
  ApiError: class extends Error {
    status: number; body: unknown;
    constructor(status: number, body: unknown) { super(`API error ${status}`); this.status = status; this.body = body; }
  },
}));

const { apiFetch, ApiError } = require('@shared/api/client') as {
  apiFetch: jest.Mock;
  ApiError: new (status: number, body: unknown) => Error;
};

it('uses the shared vehicle routes', async () => {
  await submitVideo('v-1');
  await resetVideo('v-1');
  await deleteVideo('v-1');
  expect(apiFetch.mock.calls).toEqual([
    ['/api/v1/vehicles/v-1/video/submit', { method: 'POST' }],
    ['/api/v1/vehicles/v-1/video/reset', { method: 'POST' }],
    ['/api/v1/vehicles/v-1/video', { method: 'DELETE' }],
  ]);
});

it('allows a retry only after 30 minutes in processing', () => {
  const since = '2026-12-31T12:00:00Z';
  const at = (minutes: number) => Date.parse(since) + minutes * 60_000;
  expect(canRetryProcessing(since, at(29))).toBe(false);
  expect(canRetryProcessing(since, at(30))).toBe(true);
  expect(canRetryProcessing('', at(30))).toBe(false);
});

it('explains 403 and 404', () => {
  expect(videoActionErrorMessage(new ApiError(403, null), 'x')).toContain('permiso');
  expect(videoActionErrorMessage(new ApiError(404, null), 'x')).toContain('no existe');
  expect(videoActionErrorMessage(new Error('offline'), 'x')).toBe('x');
});
