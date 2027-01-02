const mockSaved = new Map<string, string | boolean>();
const mockDelete = jest.fn();

jest.mock('../recordingFiles', () => ({
  deleteLeftoverRecordings: (paths: string[]) => mockDelete(paths),
}));
jest.mock('@shared/native-config/storage', () => ({
  storage: {
    getString: (key: string) => mockSaved.get(key),
    getBoolean: (key: string) => mockSaved.get(key),
    set: (key: string, value: string | boolean) => mockSaved.set(key, value),
    delete: (key: string) => mockSaved.delete(key),
  },
}));

/** Loads fresh stores, as a launch does */
function launch() {
  jest.resetModules();
  const { useRecordingStore } = require('@store/recordingStore') as typeof import('@store/recordingStore');
  const { cleanUpRecordingsOnce } = require('../recordingsCleanup') as typeof import('../recordingsCleanup');
  cleanUpRecordingsOnce();
  return useRecordingStore;
}

beforeEach(() => {
  mockSaved.clear();
  mockDelete.mockReset().mockReturnValue(true);
});

it('runs once, keeping what the saved recordings and the queue use', () => {
  mockSaved.set('recording-store', JSON.stringify({
    state: { savedRecordings: [{ id: 'a', videoPath: '/cache/a.mp4' }] }, version: 0,
  }));
  mockSaved.set('video-upload-queue', JSON.stringify({
    state: { entries: [{ vehicleId: 'b', videoPath: '/cache/b.mp4', state: 'queued' }] }, version: 0,
  }));
  launch();
  launch();
  expect(mockDelete.mock.calls).toEqual([[['/cache/a.mp4', '/cache/b.mp4']]]);
});

it('runs again on the next launch while there is something left to do', () => {
  mockDelete.mockReturnValueOnce(false);
  launch();
  launch();
  launch();
  expect(mockDelete).toHaveBeenCalledTimes(2);
});

it.each(['recording-store', 'video-upload-queue'])(
  'never deletes anything if %s could not be read, not even on later launches',
  (key) => {
    mockSaved.set(key, '{broken');
    // Any change saves the list again, now readable but empty
    launch().getState().setStatus('idle');
    mockSaved.delete(key);
    launch();
    expect(mockDelete).not.toHaveBeenCalled();
  },
);
