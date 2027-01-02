import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { ApiError } from '@shared/api/client';
import { useAuthStore } from '@store/authStore';
import { useRecordingStore } from '@store/recordingStore';
import { useVideoUploadActivity, useVideoUploadStore } from '@store/videoUploadStore';
import type { SavedRecording } from '@features/recording';
import {
  backgroundWait, startKeepAlive, stopKeepAlive, updateKeepAlive,
} from '../../../../modules/upload-keep-alive';
import { deleteRecordingFile } from './recordingFiles';
import {
  completeVideo, isTemporaryUploadError, transferVideo, uploadErrorMessage,
} from './vehicleVideoUploadService';

const RETRY_WAITS_MS = [5_000, 15_000, 60_000, 180_000, 300_000];
const MAX_UPDATE_GAP_MS = 60_000;

let started = false;
let draining = false;
let current: { vehicleId: string; abort: AbortController } | null = null;
let skipWait: (() => void) | null = null;
// A token the API refused. The queue waits for another login instead of failing every entry.
let refusedToken: string | null = null;
let notifiedPercent = -1;
let notifiedAt = 0;

const queue = () => useVideoUploadStore.getState();

/** Restores the queue after a launch and keeps it moving. Safe to call more than once. */
export function startVideoUploadRunner(): void {
  if (started) return;
  started = true;

  for (const entry of queue().entries) {
    // The transfer died with the app. A confirming entry keeps its videoId and resumes there.
    if (entry.state === 'uploading') queue().update(entry.vehicleId, { state: 'queued' });
  }

  useAuthStore.subscribe((s, previous) => {
    if (s.token !== previous.token) void drain();
  });
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    skipWait?.();
    // Android may have stopped or refused the service while in background
    if (draining) showNotification(true);
    void drain();
  });
  void drain();
}

export function enqueueVideoUpload(vehicleId: string, recording: SavedRecording): void {
  cancelVideoUpload(vehicleId);
  queue().add({
    vehicleId,
    videoPath: recording.videoPath,
    sensorLogPath: recording.sensorLogPath ?? null,
    durationSeconds: recording.durationSeconds,
    state: 'queued',
    videoId: null,
    errorMessage: null,
  });
  void drain();
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    // Uploads work without it, just with no visible notification
    PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS!).catch(() => {});
  }
}

/**
 * Queues a recording that just finished and deletes the older ones of its vehicle, which it
 * replaces along with their upload. Only for new recordings, not for uploading a saved one.
 */
export function enqueueNewRecording(vehicleId: string, recording: SavedRecording): void {
  enqueueVideoUpload(vehicleId, recording);
  // The list is newest first, so a late call cannot delete a newer recording
  const saved = useRecordingStore.getState().savedRecordings;
  const older = saved.slice(saved.findIndex((r) => r.id === recording.id) + 1);
  deleteRecordings((r) => r.vehicleId === vehicleId && older.includes(r));
}

export function retryVideoUpload(vehicleId: string): void {
  const entry = queue().entries.find((e) => e.vehicleId === vehicleId);
  if (entry?.state !== 'failed') return;
  refusedToken = null;
  queue().update(vehicleId, {
    state: entry.videoId ? 'confirming' : 'queued',
    errorMessage: null,
  });
  void drain();
}

/** Stops the upload but keeps the recording. */
export function cancelVideoUpload(vehicleId: string): void {
  queue().remove(vehicleId);
  if (current?.vehicleId === vehicleId) {
    current.abort.abort();
    skipWait?.();
  }
}

/**
 * Cancels any upload and deletes every local recording of the vehicle. Only for when the user
 * deletes the recording or the vehicle, never for deleting the video on the server.
 */
export function discardLocalVideo(vehicleId: string): void {
  cancelVideoUpload(vehicleId);
  deleteRecordings((r) => r.vehicleId === vehicleId);
}

function deleteRecordings(matches: (recording: SavedRecording) => boolean): void {
  const { savedRecordings, deleteRecording } = useRecordingStore.getState();
  for (const recording of savedRecordings.filter(matches)) {
    deleteRecordingFile(recording.videoPath);
    deleteRecordingFile(recording.sensorLogPath);
    deleteRecording(recording.id);
  }
}

function nextEntry() {
  return queue().entries.find((e) => e.state !== 'failed');
}

async function drain(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    for (;;) {
      const { token } = useAuthStore.getState();
      const entry = nextEntry();
      if (!entry || !token || token === refusedToken) break;
      await upload(entry.vehicleId, token);
    }
  } finally {
    draining = false;
    stopKeepAlive();
  }
}

async function upload(vehicleId: string, token: string): Promise<void> {
  const entry = queue().entries.find((e) => e.vehicleId === vehicleId)!;
  const abort = new AbortController();
  const { signal } = abort;
  current = { vehicleId, abort };
  queue().update(vehicleId, { state: entry.videoId ? 'confirming' : 'uploading' });
  useVideoUploadActivity.setState({ progress: entry.videoId ? 1 : 0 });
  showNotification(true);

  try {
    let { videoId } = entry;
    if (!videoId) {
      videoId = await withRetries(signal, () => {
        setProgress(0);
        return transferVideo(vehicleId, entry.videoPath, signal, (fraction) => {
          if (!signal.aborted) setProgress(fraction);
        });
      });
      if (signal.aborted) return;
      queue().update(vehicleId, { state: 'confirming', videoId });
    }

    const confirmedId = videoId;
    const video = await withRetries(signal, () =>
      completeVideo(vehicleId, confirmedId, entry.sensorLogPath, entry.durationSeconds, signal));
    if (signal.aborted) return;
    // Together, so the vehicle page goes from the upload to the video with nothing in between
    useVideoUploadActivity.setState({ lastUploaded: video });
    queue().remove(vehicleId);
    // Only what was uploaded: another recording of the vehicle may not be
    deleteRecordings((r) => r.videoPath === entry.videoPath);
  } catch (e: unknown) {
    if (signal.aborted) return;
    console.error('Upload video failed:', e);
    const status = e instanceof ApiError ? e.status : undefined;
    if (status === 401) refusedToken = token;
    queue().update(vehicleId, {
      state: 'failed',
      errorMessage: uploadErrorMessage(e),
      // 422: storage does not have the file after all, so a retry must send it again
      ...(status === 422 && { videoId: null }),
    });
  } finally {
    current = null;
  }
}

async function withRetries<T>(signal: AbortSignal, run: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (e: unknown) {
      const wait = RETRY_WAITS_MS[attempt];
      if (signal.aborted || wait === undefined || !isTemporaryUploadError(e)) throw e;
      const skipped = await new Promise<boolean>((resolve) => {
        skipWait = () => resolve(true);
        void backgroundWait(wait).then(() => resolve(false));
      });
      skipWait = null;
      if (signal.aborted) throw e;
      // Opening the app tries again at once, but must not use up the automatic retries
      if (skipped) attempt--;
    }
  }
}

function setProgress(progress: number): void {
  useVideoUploadActivity.setState({ progress });
  showNotification(false);
}

/**
 * Android drops notifications updated too often, so only whole percentages are sent. An unchanged
 * one is repeated every minute, because updates also keep the CPU awake and 1% can take long.
 */
function showNotification(start: boolean): void {
  const percent = Math.round(useVideoUploadActivity.getState().progress * 100);
  const now = Date.now();
  if (!start && percent === notifiedPercent && now - notifiedAt < MAX_UPDATE_GAP_MS) return;
  notifiedPercent = percent;
  notifiedAt = now;
  const waiting = queue().entries.filter((e) => e.state === 'queued').length;
  const text = waiting > 0 ? `${waiting} en espera` : '';
  (start ? startKeepAlive : updateKeepAlive)(`Subiendo video · ${percent}%`, text, percent);
}
