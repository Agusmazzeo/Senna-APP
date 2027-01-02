import { useVideoUploadActivity, useVideoUploadStore, type VideoUploadEntry } from '../videoUploadStore';

const mockSaved = new Map<string, string>();
jest.mock('@shared/native-config/storage', () => ({
  storage: {
    getString: (key: string) => mockSaved.get(key),
    set: (key: string, value: string) => mockSaved.set(key, value),
    delete: (key: string) => mockSaved.delete(key),
  },
}));

const entry = (vehicleId: string): VideoUploadEntry => ({
  vehicleId,
  videoPath: `recordings/${vehicleId}.mp4`,
  sensorLogPath: null,
  durationSeconds: 39,
  state: 'queued',
  videoId: null,
  errorMessage: null,
});
const ids = () => useVideoUploadStore.getState().entries.map((e) => e.vehicleId);

beforeEach(() => useVideoUploadStore.setState({ entries: [] }));

it('keeps one entry per vehicle, oldest first', () => {
  const { add, update, remove } = useVideoUploadStore.getState();
  add(entry('a'));
  add(entry('b'));
  add(entry('a'));
  expect(ids()).toEqual(['b', 'a']);
  update('b', { state: 'failed' });
  expect(useVideoUploadStore.getState().entries[0]!.state).toBe('failed');
  remove('b');
  expect(ids()).toEqual(['a']);
});

it('restores the queue after a restart, without the progress', async () => {
  useVideoUploadStore.getState().add({ ...entry('a'), state: 'confirming', videoId: 'vid-1' });
  useVideoUploadActivity.setState({ progress: 0.4 });
  expect([...mockSaved.values()].join()).not.toContain('progress');

  const saved = mockSaved.get('video-upload-queue')!;
  useVideoUploadStore.setState({ entries: [] });
  mockSaved.set('video-upload-queue', saved);
  await useVideoUploadStore.persist.rehydrate();
  expect(useVideoUploadStore.getState().entries).toEqual([
    { ...entry('a'), state: 'confirming', videoId: 'vid-1' },
  ]);
});
