import { AppState } from 'react-native';
import type { VideoUploadEntry } from '@store/videoUploadStore';

jest.mock('../recordingFiles', () => ({ deleteRecordingFile: jest.fn() }));
jest.mock('@shared/api/client', () => ({
  ApiError: class extends Error {
    status: number;
    constructor(status: number) { super(`API error ${status}`); this.status = status; }
  },
}));
jest.mock('../vehicleVideoUploadService', () => {
  const { ApiError } = jest.requireMock('@shared/api/client');
  return {
    transferVideo: jest.fn(),
    completeVideo: jest.fn(),
    isTemporaryUploadError: (e: unknown) => !(e instanceof ApiError),
    uploadErrorMessage: (e: Error) => e.message,
  };
});
jest.mock('../../../../../modules/upload-keep-alive', () => ({
  startKeepAlive: jest.fn(() => true),
  updateKeepAlive: jest.fn(),
  stopKeepAlive: jest.fn(),
  backgroundWait: jest.fn(),
}));

// The runner keeps state at module level, so every test loads a fresh copy
function load() {
  jest.resetModules();
  const { ApiError } = require('@shared/api/client') as { ApiError: new (s: number) => Error };
  const service = require('../vehicleVideoUploadService') as Record<'transferVideo' | 'completeVideo', jest.Mock>;
  const keepAlive = require('../../../../../modules/upload-keep-alive') as Record<string, jest.Mock>;
  const files = require('../recordingFiles') as { deleteRecordingFile: jest.Mock };
  const { useVideoUploadStore, useVideoUploadActivity } = require('@store/videoUploadStore') as typeof import('@store/videoUploadStore');
  const { useRecordingStore } = require('@store/recordingStore') as typeof import('@store/recordingStore');
  const { useAuthStore } = require('@store/authStore') as typeof import('@store/authStore');
  const runner = require('../videoUploadRunner') as typeof import('../videoUploadRunner');
  jest.clearAllMocks();
  useAuthStore.setState({ token: 'jwt' });
  service.transferVideo.mockImplementation((id: string) => Promise.resolve(`vid-${id}`));
  service.completeVideo.mockImplementation((vehicle_id: string, id: string) => Promise.resolve({ id, vehicle_id }));
  keepAlive.backgroundWait!.mockResolvedValue(undefined);
  return {
    ApiError, service, keepAlive, files, runner, useVideoUploadStore, useVideoUploadActivity,
    useRecordingStore, useAuthStore,
    entries: () => useVideoUploadStore.getState().entries,
  };
}

const recording = (id: string) => ({
  id: `rec-${id}`,
  videoPath: `recordings/${id}.mp4`,
  sensorLogPath: `recordings/${id}.json`,
  thumbnailPath: null,
  createdAt: '2027-01-02T00:00:00Z',
  durationSeconds: 39,
  vehicleId: id,
});
const entry = (vehicleId: string, changes: Partial<VideoUploadEntry> = {}): VideoUploadEntry => ({
  vehicleId,
  videoPath: `recordings/${vehicleId}.mp4`,
  sensorLogPath: `recordings/${vehicleId}.json`,
  durationSeconds: 39,
  state: 'queued',
  videoId: null,
  errorMessage: null,
  ...changes,
});
const settle = () => new Promise((resolve) => { setImmediate(resolve); });
/** A promise resolved by hand */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

beforeEach(() => { jest.spyOn(console, 'error').mockImplementation(() => {}); });

it('uploads one video at a time, oldest first, and removes the local copies', async () => {
  const t = load();
  const first = deferred<string>();
  t.service.transferVideo.mockReturnValueOnce(first.promise);
  t.useRecordingStore.setState({ savedRecordings: [recording('a'), recording('b')] });
  t.runner.enqueueVideoUpload('a', recording('a'));
  t.runner.enqueueVideoUpload('b', recording('b'));
  await settle();
  expect(t.service.transferVideo).toHaveBeenCalledTimes(1);
  expect(t.entries().map((e) => e.state)).toEqual(['uploading', 'queued']);

  first.resolve('vid-a');
  await settle();
  expect(t.service.transferVideo.mock.calls.map(([id]) => id)).toEqual(['a', 'b']);
  expect(t.service.completeVideo.mock.calls[0]!.slice(0, 4)).toEqual(['a', 'vid-a', 'recordings/a.json', 39]);
  expect(t.entries()).toEqual([]);
  expect(t.useRecordingStore.getState().savedRecordings).toEqual([]);
  expect(t.files.deleteRecordingFile.mock.calls.flat()).toEqual([
    'recordings/a.mp4', 'recordings/a.json', 'recordings/b.mp4', 'recordings/b.json',
  ]);
  expect(t.useVideoUploadActivity.getState().lastUploaded).toEqual({ id: 'vid-b', vehicle_id: 'b' });
});

it('keeps another recording of the same vehicle when one finishes uploading', async () => {
  const t = load();
  const other = { ...recording('a'), id: 'rec-other', videoPath: '/cache/other.mp4', sensorLogPath: null };
  t.useRecordingStore.setState({ savedRecordings: [recording('a'), other] });
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  expect(t.useRecordingStore.getState().savedRecordings).toEqual([other]);
  expect(t.files.deleteRecordingFile).not.toHaveBeenCalledWith('/cache/other.mp4');
});

it('runs the service only while there is work, and shows progress and how many wait', async () => {
  const t = load();
  const first = deferred<string>();
  t.service.transferVideo.mockReturnValueOnce(first.promise);
  t.runner.enqueueVideoUpload('a', recording('a'));
  t.runner.enqueueVideoUpload('b', recording('b'));
  await settle();
  expect(t.keepAlive.startKeepAlive).toHaveBeenCalledWith('Subiendo video · 0%', '', 0);

  const onProgress = t.service.transferVideo.mock.calls[0]![3] as (fraction: number) => void;
  onProgress(0.42);
  onProgress(0.421);
  expect(t.keepAlive.updateKeepAlive).toHaveBeenCalledTimes(1);
  expect(t.keepAlive.updateKeepAlive).toHaveBeenCalledWith('Subiendo video · 42%', '1 en espera', 42);
  expect(t.keepAlive.stopKeepAlive).not.toHaveBeenCalled();

  first.resolve('vid-a');
  await settle();
  expect(t.keepAlive.stopKeepAlive).toHaveBeenCalledTimes(1);
});

it('repeats an unchanged percentage every minute, which keeps the CPU awake', async () => {
  const t = load();
  const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
  t.service.transferVideo.mockReturnValueOnce(new Promise(() => {}));
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  const onProgress = t.service.transferVideo.mock.calls[0]![3] as (fraction: number) => void;
  onProgress(0.001);
  now.mockReturnValue(1_059_999);
  onProgress(0.002);
  expect(t.keepAlive.updateKeepAlive).not.toHaveBeenCalled();
  now.mockReturnValue(1_060_000);
  onProgress(0.003);
  onProgress(0.004);
  expect(t.keepAlive.updateKeepAlive).toHaveBeenCalledTimes(1);
  now.mockRestore();
});

it('retries a lost connection with increasing waits, then fails and continues with the next', async () => {
  const t = load();
  t.service.transferVideo.mockImplementation((id: string) =>
    (id === 'a' ? Promise.reject(new Error('offline')) : Promise.resolve('vid-b')));
  t.runner.enqueueVideoUpload('a', recording('a'));
  t.runner.enqueueVideoUpload('b', recording('b'));
  await settle();
  expect(t.keepAlive.backgroundWait!.mock.calls.flat()).toEqual([5_000, 15_000, 60_000, 180_000, 300_000]);
  expect(t.entries()).toMatchObject([{ vehicleId: 'a', state: 'failed', errorMessage: 'offline' }]);
  expect(t.files.deleteRecordingFile).not.toHaveBeenCalledWith('recordings/a.mp4');
});

it('retries only the confirmation once storage has the file', async () => {
  const t = load();
  t.service.completeVideo.mockRejectedValueOnce(new Error('offline'));
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  expect(t.service.transferVideo).toHaveBeenCalledTimes(1);
  expect(t.service.completeVideo.mock.calls.map(([, id]) => id)).toEqual(['vid-a', 'vid-a']);
  expect(t.entries()).toEqual([]);
});

it('keeps the recording when the confirmation never succeeds', async () => {
  const t = load();
  t.service.completeVideo.mockRejectedValue(new Error('not understood'));
  t.useRecordingStore.setState({ savedRecordings: [recording('a')] });
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  expect(t.entries()).toMatchObject([{ vehicleId: 'a', state: 'failed', videoId: 'vid-a' }]);
  expect(t.useRecordingStore.getState().savedRecordings).toHaveLength(1);
  expect(t.files.deleteRecordingFile).not.toHaveBeenCalled();
  expect(t.useVideoUploadActivity.getState().lastUploaded).toBeNull();
});

it('fails at once when the API refuses, and a manual retry starts over', async () => {
  const t = load();
  t.service.transferVideo.mockRejectedValueOnce(new t.ApiError(409));
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  expect(t.keepAlive.backgroundWait).not.toHaveBeenCalled();
  expect(t.entries()[0]).toMatchObject({ state: 'failed', errorMessage: 'API error 409' });

  t.runner.retryVideoUpload('a');
  await settle();
  expect(t.service.transferVideo).toHaveBeenCalledTimes(2);
  expect(t.entries()).toEqual([]);
});

it('sends the file again when the API says storage does not have it', async () => {
  const t = load();
  t.service.completeVideo.mockRejectedValueOnce(new t.ApiError(422));
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  expect(t.entries()[0]).toMatchObject({ state: 'failed', videoId: null });
});

it('holds the queue when the login expired, and resumes it after another login', async () => {
  const t = load();
  t.runner.startVideoUploadRunner();
  t.service.completeVideo.mockRejectedValueOnce(new t.ApiError(401));
  t.runner.enqueueVideoUpload('a', recording('a'));
  t.runner.enqueueVideoUpload('b', recording('b'));
  await settle();
  expect(t.entries()).toMatchObject([
    { vehicleId: 'a', state: 'failed', videoId: 'vid-a' }, { vehicleId: 'b', state: 'queued' },
  ]);

  t.useAuthStore.setState({ token: null });
  t.useAuthStore.setState({ token: 'new-jwt' });
  await settle();
  expect(t.entries()).toMatchObject([{ vehicleId: 'a', state: 'failed' }]);

  t.runner.retryVideoUpload('a');
  await settle();
  expect(t.service.transferVideo).toHaveBeenCalledTimes(2);
  expect(t.entries()).toEqual([]);
});

it('cancels the transfer but keeps the recording', async () => {
  const t = load();
  const transfer = deferred<string>();
  t.service.transferVideo.mockReturnValueOnce(transfer.promise);
  t.useRecordingStore.setState({ savedRecordings: [recording('a')] });
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  t.runner.cancelVideoUpload('a');
  expect((t.service.transferVideo.mock.calls[0]![2] as AbortSignal).aborted).toBe(true);
  expect(t.entries()).toEqual([]);

  transfer.resolve('vid-a');
  await settle();
  expect(t.service.completeVideo).not.toHaveBeenCalled();
  expect(t.useRecordingStore.getState().savedRecordings).toHaveLength(1);
  expect(t.files.deleteRecordingFile).not.toHaveBeenCalled();
});

it('cancels during a retry wait without waiting for it to end', async () => {
  const t = load();
  t.keepAlive.backgroundWait!.mockReturnValue(new Promise(() => {}));
  t.service.transferVideo.mockRejectedValueOnce(new Error('offline'));
  t.runner.enqueueVideoUpload('a', recording('a'));
  t.runner.enqueueVideoUpload('b', recording('b'));
  await settle();
  t.runner.cancelVideoUpload('a');
  await settle();
  expect(t.service.completeVideo.mock.calls.map(([id]) => id)).toEqual(['b']);
  expect(t.entries()).toEqual([]);
});

it('discards the upload, every recording of the vehicle and their files', async () => {
  const t = load();
  t.service.transferVideo.mockReturnValue(new Promise(() => {}));
  const older = { ...recording('a'), id: 'rec-old', videoPath: '/cache/old.mp4', sensorLogPath: null };
  t.useRecordingStore.setState({ savedRecordings: [recording('a'), older, recording('b')] });
  t.runner.enqueueVideoUpload('a', recording('a'));
  t.runner.discardLocalVideo('a');
  expect(t.entries()).toEqual([]);
  expect(t.useRecordingStore.getState().savedRecordings.map((r) => r.id)).toEqual(['rec-b']);
  expect(t.files.deleteRecordingFile).toHaveBeenCalledWith('/cache/old.mp4');
});

it('after a restart sends an interrupted transfer again and only confirms a finished one', async () => {
  const t = load();
  t.useVideoUploadStore.setState({
    entries: [
      entry('a', { state: 'uploading' }),
      entry('b', { state: 'confirming', videoId: 'vid-b' }),
      entry('c', { state: 'failed', errorMessage: 'x' }),
    ],
  });
  t.runner.startVideoUploadRunner();
  t.runner.startVideoUploadRunner();
  await settle();
  expect(t.service.transferVideo.mock.calls.map(([id]) => id)).toEqual(['a']);
  expect(t.service.completeVideo.mock.calls.map(([, id]) => id)).toEqual(['vid-a', 'vid-b']);
  expect(t.entries()).toMatchObject([{ vehicleId: 'c', state: 'failed' }]);
});

it('waits for a login before uploading', async () => {
  const t = load();
  t.useAuthStore.setState({ token: null });
  t.useVideoUploadStore.setState({ entries: [entry('a', { state: 'uploading' })] });
  t.runner.startVideoUploadRunner();
  await settle();
  expect(t.service.transferVideo).not.toHaveBeenCalled();
  expect(t.entries()[0]!.state).toBe('queued');
  t.useAuthStore.setState({ token: 'jwt' });
  await settle();
  expect(t.entries()).toEqual([]);
});

it('retries at once when the app returns to the foreground', async () => {
  const t = load();
  const { AppState: FreshAppState } = require('react-native') as { AppState: typeof AppState };
  const listen = jest.spyOn(FreshAppState, 'addEventListener');
  t.keepAlive.backgroundWait!.mockReturnValue(new Promise(() => {}));
  t.service.transferVideo.mockRejectedValueOnce(new Error('offline'));
  t.runner.startVideoUploadRunner();
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  expect(t.entries()).toHaveLength(1);
  listen.mock.calls[0]![1]('active');
  await settle();
  expect(t.entries()).toEqual([]);
});

it('does not use up the automatic retries when the app is opened', async () => {
  const t = load();
  const { AppState: FreshAppState } = require('react-native') as { AppState: typeof AppState };
  const listen = jest.spyOn(FreshAppState, 'addEventListener');
  let endWait = () => {};
  t.keepAlive.backgroundWait!.mockImplementation(
    () => new Promise<void>((resolve) => { endWait = resolve; }),
  );
  t.service.transferVideo.mockRejectedValue(new Error('offline'));
  t.runner.startVideoUploadRunner();
  t.runner.enqueueVideoUpload('a', recording('a'));
  await settle();
  for (let i = 0; i < 10; i++) {
    listen.mock.calls[0]![1]('active');
    await settle();
  }
  expect(t.service.transferVideo).toHaveBeenCalledTimes(11);
  expect(t.entries()[0]!.state).toBe('uploading');
  endWait();
  await settle();
  const waits = t.keepAlive.backgroundWait!.mock.calls.flat();
  expect(waits).toEqual([...Array(11).fill(5_000), 15_000]);
});

describe('a new recording of a vehicle', () => {
  const older = { ...recording('a'), id: 'rec-old', videoPath: 'recordings/old.mp4', sensorLogPath: 'recordings/old.json' };
  const loose = { ...recording('a'), id: 'rec-loose', videoPath: 'loose.mp4', vehicleId: null };

  it('replaces the older ones and their upload, even one in progress', async () => {
    const t = load();
    const stuck = deferred<string>();
    t.service.transferVideo.mockReturnValueOnce(stuck.promise).mockReturnValueOnce(new Promise(() => {}));
    t.useRecordingStore.setState({ savedRecordings: [older, recording('b'), loose] });
    t.runner.enqueueVideoUpload('a', older);
    await settle();
    const signal = t.service.transferVideo.mock.calls[0]![2] as AbortSignal;

    t.useRecordingStore.getState().addSavedRecording(recording('a'));
    t.runner.enqueueNewRecording('a', recording('a'));

    expect(signal.aborted).toBe(true);
    expect(t.entries().map((e) => e.videoPath)).toEqual(['recordings/a.mp4']);
    expect(t.useRecordingStore.getState().savedRecordings).toEqual([recording('a'), recording('b'), loose]);
    expect(t.files.deleteRecordingFile.mock.calls.flat()).toEqual([older.videoPath, older.sensorLogPath]);
  });

  it('never deletes a newer one', () => {
    const t = load();
    t.useAuthStore.setState({ token: null });
    t.useRecordingStore.setState({ savedRecordings: [recording('a'), older] });
    t.runner.enqueueNewRecording('a', older);
    expect(t.useRecordingStore.getState().savedRecordings).toEqual([recording('a'), older]);
    expect(t.files.deleteRecordingFile).not.toHaveBeenCalled();
  });
});
