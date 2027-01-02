import { storage } from '@shared/native-config/storage';
import { useRecordingStore } from '@store/recordingStore';
import { useVideoUploadStore } from '@store/videoUploadStore';
import { deleteLeftoverRecordings } from './recordingFiles';

const DONE_KEY = 'leftover_recordings_deleted';

/**
 * Earlier versions never deleted a video file, so discarded recordings piled up. This removes
 * them once; since then every recording is deleted together with its file.
 */
export function cleanUpRecordingsOnce(): void {
  if (storage.getBoolean(DONE_KEY)) return;
  // If a list could not be read, its recordings look unused. By the next launch it may have been
  // saved again, empty, so the cleanup must not run then either.
  const listsAreKnown =
    useRecordingStore.persist.hasHydrated() && useVideoUploadStore.persist.hasHydrated();
  const finished = !listsAreKnown || deleteLeftoverRecordings([
    ...useRecordingStore.getState().savedRecordings.map((r) => r.videoPath),
    ...useVideoUploadStore.getState().entries.map((e) => e.videoPath),
  ]);
  if (finished) storage.set(DONE_KEY, true);
}
