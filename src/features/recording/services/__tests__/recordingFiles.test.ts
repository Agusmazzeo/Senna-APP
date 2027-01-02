import { deleteLeftoverRecordings, deleteRecordingFile, storeRecording } from '../recordingFiles';

const mockFiles = new Map<string, string>();
const mockModified = new Map<string, number>();

jest.mock('expo-file-system', () => {
  const join = (parts: (string | { uri: string })[]) =>
    parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/');
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = join(parts); }
    get name() { return this.uri.split('/').pop()!; }
    get lastModified() { return mockModified.get(this.uri) ?? 0; }
    get exists() { return mockFiles.has(this.uri); }
    moveSync(to: File) {
      if (!this.exists) throw new Error('missing');
      mockFiles.set(to.uri, mockFiles.get(this.uri)!);
      mockFiles.delete(this.uri);
    }
    writeSync(content: string) { mockFiles.set(this.uri, content); }
    delete() {
      if (!mockFiles.delete(this.uri)) throw new Error('missing');
    }
  }
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = join(parts); }
    get name() { return this.uri.split('/').filter(Boolean).pop()!; }
    get lastModified() { return mockModified.get(this.uri) ?? 0; }
    create() {}
    list() {
      return [...mockFiles.keys()]
        .filter((uri) => uri.startsWith(`${this.uri}/`))
        .map((uri) => (uri.endsWith('/') ? new Directory(uri) : new File(uri)));
    }
  }
  return {
    File,
    Directory,
    Paths: { document: new Directory('file:///docs'), cache: new Directory('file:///cache') },
  };
});

const sample = { timestamp: 1 } as never;

// jest-expo runs as iOS by default
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));

beforeEach(() => {
  mockFiles.clear();
  mockModified.clear();
});

it('moves the video out of the cache and writes the sensor log next to it', () => {
  mockFiles.set('file:///cache/a.mp4', 'video');
  expect(storeRecording('rec-1', '/cache/a.mp4', [sample])).toEqual({
    videoPath: 'recordings/rec-1.mp4',
    sensorLogPath: 'recordings/rec-1.json',
  });
  expect([...mockFiles]).toEqual([
    ['file:///docs/recordings/rec-1.mp4', 'video'],
    ['file:///docs/recordings/rec-1.json', JSON.stringify([sample])],
  ]);
});

it('writes no sensor log when there are no samples', () => {
  mockFiles.set('file:///cache/a.mp4', 'video');
  expect(storeRecording('rec-1', '/cache/a.mp4', []).sensorLogPath).toBeNull();
});

it('keeps the original path when the move fails', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  expect(storeRecording('rec-1', '/cache/gone.mp4', [sample])).toEqual({
    videoPath: '/cache/gone.mp4',
    sensorLogPath: null,
  });
});

it('deletes stored and older absolute paths, and ignores missing files', () => {
  mockFiles.set('file:///docs/recordings/rec-1.mp4', 'video');
  mockFiles.set('file:///cache/old.mp4', 'video');
  deleteRecordingFile('recordings/rec-1.mp4');
  deleteRecordingFile('/cache/old.mp4');
  deleteRecordingFile('recordings/gone.mp4');
  deleteRecordingFile(null);
  expect(mockFiles.size).toBe(0);
});

describe('deleteLeftoverRecordings', () => {
  const NOW = 1_800_000_000_000;
  const HOUR = 60 * 60 * 1000;
  const addFile = (uri: string, modified = NOW - 2 * HOUR) => {
    mockFiles.set(uri, 'x');
    mockModified.set(uri, modified);
  };
  const left = () => [...mockFiles.keys()];

  it('deletes unused recordings and keeps the used ones, whatever the form of their path', () => {
    addFile('file:///cache/mrousavy1.mp4');
    addFile('file:///cache/mrousavy2.mp4');
    addFile('file:///cache/mrousavy3.mp4');
    expect(deleteLeftoverRecordings(
      ['/data/user/0/app/cache/mrousavy2.mp4', 'file:///data/data/app/cache/mrousavy3.mp4'], NOW,
    )).toBe(true);
    expect(left()).toEqual(['file:///cache/mrousavy2.mp4', 'file:///cache/mrousavy3.mp4']);
  });

  it('touches nothing that is not a camera recording in the cache folder', () => {
    const others = [
      'file:///cache/mrousavy1.jpg',
      'file:///cache/mrousavy.mp4',
      'file:///cache/mrousavy1.mp4.part',
      'file:///cache/my-mrousavy1.mp4',
      'file:///cache/other.mp4',
      'file:///cache/mrousavy1.mp4/',
      'file:///docs/recordings/rec-1.mp4',
      'file:///docs/mrousavy1.mp4',
    ];
    others.forEach((uri) => addFile(uri));
    expect(deleteLeftoverRecordings([], NOW)).toBe(true);
    expect(left()).toEqual(others);
  });

  it('keeps a file that may be a recording in progress, and reports there is more to do', () => {
    addFile('file:///cache/mrousavy1.mp4', NOW - 1000);
    addFile('file:///cache/mrousavy2.mp4', 0);
    addFile('file:///cache/mrousavy3.mp4');
    expect(deleteLeftoverRecordings([], NOW)).toBe(false);
    expect(left()).toEqual(['file:///cache/mrousavy1.mp4', 'file:///cache/mrousavy2.mp4']);
  });
});
