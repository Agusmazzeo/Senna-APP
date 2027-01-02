import {
  completeVideo, isTemporaryUploadError, MissingVideoFileError, StorageError, transferVideo,
  uploadErrorMessage,
} from '../vehicleVideoUploadService';

const mockFile = { size: 1234, exists: true, text: jest.fn() };
const mockUploadAsync = jest.fn();
const mockUploadTask = jest.fn();
const mockWait = jest.fn();

jest.mock('../recordingFiles', () => ({ recordingFile: () => mockFile }));
jest.mock('../../../../../modules/upload-keep-alive', () => ({
  backgroundWait: (ms: number) => mockWait(ms),
}));
jest.mock('expo-file-system', () => ({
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
const signal = new AbortController().signal;
const transfer = (onProgress = jest.fn()) =>
  transferVideo('v-1', 'recordings/a.mp4', signal, onProgress);

beforeEach(() => {
  mockFile.size = 1234;
  mockFile.exists = true;
  mockFile.text.mockReset().mockResolvedValue('[{"timestamp":1}]');
  mockWait.mockReset().mockReturnValue(new Promise(() => {}));
  apiFetch.mockReset();
  mockUploadAsync.mockReset().mockResolvedValue({ status: 200, body: '' });
  mockUploadTask.mockReset();
});

it('asks for a URL and PUTs the file with only the signed headers', async () => {
  apiFetch.mockResolvedValueOnce(target);
  const onProgress = jest.fn();
  await expect(transfer(onProgress)).resolves.toBe('vid-1');

  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/vehicles/v-1/video/upload-url');
  expect(JSON.parse(apiFetch.mock.calls[0][1].body)).toEqual({ content_type: 'video/mp4', size_bytes: 1234 });

  const [file, url, options] = mockUploadTask.mock.calls[0];
  expect(file).toBe(mockFile);
  expect(url).toBe(target.upload_url);
  expect(options).toMatchObject({ httpMethod: 'PUT', uploadType: 0, signal });
  expect(options.headers).toEqual(target.headers);
  options.onProgress({ bytesSent: 617, totalBytes: 1234 });
  expect(onProgress).toHaveBeenCalledWith(0.5);
  expect(apiFetch).toHaveBeenCalledTimes(1);
});

it('completes with the stored sensor log and the duration', async () => {
  apiFetch.mockResolvedValueOnce({ id: 'vid-1' });
  await expect(completeVideo('v-1', 'vid-1', 'recordings/a.json', 39, signal)).resolves.toEqual({ id: 'vid-1' });
  expect(apiFetch.mock.calls[0][0]).toBe('/api/v1/vehicles/v-1/video/complete');
  expect(JSON.parse(apiFetch.mock.calls[0][1].body)).toEqual({
    video_id: 'vid-1',
    content_type: 'video/mp4',
    gyroscope_data: '[{"timestamp":1}]',
    duration_seconds: 39,
  });
});

it.each([null, {}, { id: 'another' }])(
  'does not accept %j as a confirmation, and allows repeating it',
  async (answer) => {
    apiFetch.mockResolvedValueOnce(answer);
    const error = await completeVideo('v-1', 'vid-1', null, 39, signal).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(isTemporaryUploadError(error)).toBe(true);
  },
);

it('omits gyroscope data when there is none', async () => {
  apiFetch.mockResolvedValue({ id: 'vid-1' });
  await completeVideo('v-1', 'vid-1', null, 39, signal);
  mockFile.exists = false;
  await completeVideo('v-1', 'vid-1', 'recordings/a.json', 39, signal);
  for (const [, init] of apiFetch.mock.calls) {
    expect(JSON.parse(init.body)).not.toHaveProperty('gyroscope_data');
  }
});

it('reports a file refused by storage as temporary, not as an API refusal', async () => {
  apiFetch.mockResolvedValueOnce(target);
  mockUploadAsync.mockResolvedValue({ status: 403, body: '<Error/>' });
  const error = await transfer().catch((e: unknown) => e);
  expect(error).toBeInstanceOf(StorageError);
  expect(error).toMatchObject({ status: 403 });
  expect(isTemporaryUploadError(error)).toBe(true);
  expect(uploadErrorMessage(error)).toBe('Error al subir. Intenta de nuevo.');
});

it('does not upload when the API refuses', async () => {
  apiFetch.mockRejectedValueOnce(new ApiError(413, null));
  await expect(transfer()).rejects.toMatchObject({ status: 413 });
  expect(mockUploadTask).not.toHaveBeenCalled();
});

it('fails before calling the API when the file is gone', async () => {
  mockFile.size = 0;
  await expect(transfer()).rejects.toBeInstanceOf(MissingVideoFileError);
  expect(apiFetch).not.toHaveBeenCalled();
});

it('aborts an API request on cancel and on timeout', async () => {
  const signals: AbortSignal[] = [];
  apiFetch.mockImplementation((_path: string, init: { signal: AbortSignal }) => {
    signals.push(init.signal);
    return new Promise(() => {});
  });
  const cancel = new AbortController();
  void completeVideo('v-1', 'vid-1', null, 39, cancel.signal);
  cancel.abort();

  let timeOut = () => {};
  mockWait.mockReturnValue(new Promise<void>((resolve) => { timeOut = resolve; }));
  void completeVideo('v-1', 'vid-1', null, 39, signal);
  expect(signals.map((s) => s.aborted)).toEqual([true, false]);
  timeOut();
  await Promise.resolve();
  expect(signals[1]!.aborted).toBe(true);
});

it('does not confirm an upload cancelled while the sensor log is read', async () => {
  const cancel = new AbortController();
  mockFile.text.mockImplementation(async () => {
    cancel.abort();
    return '[]';
  });
  await expect(completeVideo('v-1', 'vid-1', 'recordings/a.json', 39, cancel.signal)).rejects.toThrow();
  expect(apiFetch).not.toHaveBeenCalled();
});

it.each([
  [401, 'Tu sesión venció'],
  [403, 'No tienes permiso'],
  [404, 'No se encontró el vehículo'],
  [409, 'ya tiene un video'],
  [413, '500 MB'],
])('explains a %i and does not retry it', (status, message) => {
  const error = new ApiError(status, null);
  expect(uploadErrorMessage(error)).toContain(message);
  expect(isTemporaryUploadError(error)).toBe(false);
});

it('retries connection and server errors, but not a missing file', () => {
  expect(isTemporaryUploadError(new Error('Network request failed'))).toBe(true);
  expect(isTemporaryUploadError(new ApiError(503, null))).toBe(true);
  expect(isTemporaryUploadError(new MissingVideoFileError())).toBe(false);
  expect(uploadErrorMessage(new MissingVideoFileError())).toContain('No se encontró el video');
});
