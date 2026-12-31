import { uploadVehicleVideo, uploadErrorMessage, MissingVideoFileError } from '../vehicleVideoUploadService';

const mockFile = { size: 1234 };
const mockUploadAsync = jest.fn();
const mockUploadTask = jest.fn();

jest.mock('expo-file-system', () => ({
  File: jest.fn(() => mockFile),
  UploadTask: jest.fn((...args: unknown[]) => {
    mockUploadTask(...args);
    return { uploadAsync: mockUploadAsync };
  }),
  UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
}));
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

const target = {
  video_id: 'vid-1',
  upload_url: 'https://storage.example/signed',
  headers: { 'Content-Type': 'video/mp4', 'x-amz-acl': 'public-read' },
};
const sample = { t: 1 } as never;

beforeEach(() => {
  mockFile.size = 1234;
  apiFetch.mockReset();
  mockUploadAsync.mockReset().mockResolvedValue({ status: 200, body: '' });
  mockUploadTask.mockReset();
});

it('asks for a URL, PUTs the file with only the signed headers, then completes', async () => {
  apiFetch.mockResolvedValueOnce(target).mockResolvedValueOnce({ id: 'vid-1', status: 'uploaded' });
  const onProgress = jest.fn();
  await expect(uploadVehicleVideo('v-1', '/tmp/a.mp4', [sample], 39, onProgress))
    .resolves.toMatchObject({ id: 'vid-1' });

  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/vehicles/v-1/video/upload-url');
  expect(JSON.parse(apiFetch.mock.calls[0][1].body)).toEqual({ content_type: 'video/mp4', size_bytes: 1234 });

  const [, url, options] = mockUploadTask.mock.calls[0];
  expect(url).toBe(target.upload_url);
  expect(options).toMatchObject({ httpMethod: 'PUT', uploadType: 0, headers: target.headers });
  options.onProgress({ bytesSent: 617, totalBytes: 1234 });
  expect(onProgress).toHaveBeenCalledWith(0.5);

  expect(apiFetch.mock.calls[1][0]).toBe('/api/v1/vehicles/v-1/video/complete');
  expect(JSON.parse(apiFetch.mock.calls[1][1].body)).toEqual({
    video_id: 'vid-1',
    content_type: 'video/mp4',
    gyroscope_data: JSON.stringify([sample]),
    duration_seconds: 39,
  });
});

it('omits gyroscope data when there is none', async () => {
  apiFetch.mockResolvedValueOnce(target).mockResolvedValueOnce({});
  await uploadVehicleVideo('v-1', '/tmp/a.mp4', [], 39);
  expect(JSON.parse(apiFetch.mock.calls[1][1].body)).not.toHaveProperty('gyroscope_data');
});

it('does not complete when storage rejects the file', async () => {
  apiFetch.mockResolvedValueOnce(target);
  mockUploadAsync.mockResolvedValue({ status: 403, body: '<Error/>' });
  await expect(uploadVehicleVideo('v-1', '/tmp/a.mp4', null, 39)).rejects.toMatchObject({ status: 403 });
  expect(apiFetch).toHaveBeenCalledTimes(1);
});

it('does not upload when the API answers 413, and explains it', async () => {
  apiFetch.mockRejectedValueOnce(new ApiError(413, null));
  const error = await uploadVehicleVideo('v-1', '/tmp/a.mp4', null, 39).catch((e: unknown) => e);
  expect(mockUploadTask).not.toHaveBeenCalled();
  expect(uploadErrorMessage(error)).toContain('500 MB');
});

it('fails before calling the API when the file is gone', async () => {
  mockFile.size = 0;
  await expect(uploadVehicleVideo('v-1', '/tmp/a.mp4', null, 39)).rejects.toBeInstanceOf(MissingVideoFileError);
  expect(apiFetch).not.toHaveBeenCalled();
});
