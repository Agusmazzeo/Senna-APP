import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { toFileUri } from '@shared/utils/fileUri';
import type { SensorSample } from '@features/recording';

const FOLDER = 'recordings';

// What VisionCamera names its recordings. Its photos have the same names but end in .jpg
const CAMERA_RECORDING = Platform.OS === 'ios'
  ? /^[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}\.mp4$/
  : /^mrousavy\d+\.mp4$/;
const RECENT_MS = 60 * 60 * 1000;

/**
 * Stored paths are relative to the documents folder, whose absolute path can change on iOS
 * after an app update. Recordings made before this existed have absolute paths.
 */
export function recordingFile(path: string): File {
  const isAbsolute = path.startsWith('/') || path.startsWith('file://');
  return isAbsolute ? new File(toFileUri(path)) : new File(Paths.document, path);
}

/**
 * Moves a new recording out of the cache, which the system may clear at any time, and saves
 * its sensor log next to it. If that fails the recording stays usable where it is.
 */
export function storeRecording(
  id: string,
  videoPath: string,
  sensorLog: SensorSample[],
): { videoPath: string; sensorLogPath: string | null } {
  const stored = { videoPath, sensorLogPath: null as string | null };
  try {
    new Directory(Paths.document, FOLDER).create({ idempotent: true, intermediates: true });
    recordingFile(videoPath).moveSync(recordingFile(`${FOLDER}/${id}.mp4`));
    stored.videoPath = `${FOLDER}/${id}.mp4`;
    if (sensorLog.length > 0) {
      recordingFile(`${FOLDER}/${id}.json`).writeSync(JSON.stringify(sensorLog));
      stored.sensorLogPath = `${FOLDER}/${id}.json`;
    }
  } catch (e: unknown) {
    console.error('Store recording failed:', e);
  }
  return stored;
}

export function deleteRecordingFile(path: string | null | undefined): void {
  if (!path) return;
  try {
    const file = recordingFile(path);
    if (file.exists) file.delete();
  } catch (e: unknown) {
    console.error('Delete recording file failed:', e);
  }
}

/**
 * Deletes recordings left in the camera's temporary folder, except those in usedPaths. Keeps
 * recent files, which may be a recording in progress. Returns whether there is nothing left to do.
 */
export function deleteLeftoverRecordings(usedPaths: string[], now = Date.now()): boolean {
  // By name: the same file can have different absolute paths
  const used = new Set(usedPaths.map((path) => path.split('/').pop()));
  let finished = true;
  try {
    const folder = Platform.OS === 'ios' ? new Directory(Paths.document, '..', 'tmp') : Paths.cache;
    for (const item of folder.list()) {
      if (!(item instanceof File) || !CAMERA_RECORDING.test(item.name) || used.has(item.name)) continue;
      // Android answers 0 when it cannot read the date
      if (item.lastModified && now - item.lastModified > RECENT_MS) deleteRecordingFile(item.uri);
      else finished = false;
    }
  } catch (e: unknown) {
    console.error('Recordings cleanup failed:', e);
    return false;
  }
  return finished;
}
