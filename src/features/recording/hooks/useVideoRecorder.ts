import { useCallback, useRef } from 'react';
import { type Camera, type VideoFile } from 'react-native-vision-camera';
import * as Haptics from 'expo-haptics';
import { useRecordingStore } from '@store/index';
import { useSensorLogger } from './useSensorLogger';
import { useGPSLogger } from './useGPSLogger';
import { buildRecordingMetadata } from '../utils/buildRecordingMetadata';
import { writeMetadataSidecar } from '../utils/writeMetadataSidecar';
import type { DetectionEvent } from '@features/recording';

export function useVideoRecorder(cameraRef: React.RefObject<Camera | null>, vehicleId: string | null = null) {
  const setStatus = useRecordingStore((s) => s.setStatus);
  const setRecordingStartedAt = useRecordingStore((s) => s.setRecordingStartedAt);
  const addSavedRecording = useRecordingStore((s) => s.addSavedRecording);
  const setLatestVideoPath = useRecordingStore((s) => s.setLatestVideoPath);

  const { flushSensorLog } = useSensorLogger();
  const { flushGPSTrack } = useGPSLogger();

  // Accumulate detection events during recording
  const detectionEventsRef = useRef<DetectionEvent[]>([]);
  const startedAtRef = useRef<number>(0);

  const startRecording = useCallback(() => {
    if (cameraRef.current == null) return;

    detectionEventsRef.current = [];
    const startedAt = Date.now();
    startedAtRef.current = startedAt;
    setRecordingStartedAt(startedAt);
    setStatus('recording');

    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    cameraRef.current.startRecording({
      fileType: 'mp4',
      onRecordingFinished: async (video: VideoFile) => {
        setStatus('stopping');

        const sensorLog = flushSensorLog();
        const gpsTrack = flushGPSTrack();
        const detectionEvents = [...detectionEventsRef.current];
        const durationSeconds = (Date.now() - startedAt) / 1000;

        const metadata = buildRecordingMetadata({
          videoPath: video.path,
          durationSeconds,
          startedAt,
          sensorLog,
          gpsTrack,
          detectionEvents,
          vehicleId,
        });

        const sidecarPath = await writeMetadataSidecar(metadata);

        addSavedRecording({
          id: metadata.id,
          videoPath: video.path,
          sidecarPath,
          thumbnailPath: null,
          createdAt: metadata.createdAt,
          durationSeconds,
          vehicleId,
        });

        // Normalise to file:// URI for expo-video (VisionCamera returns bare paths on Android)
        const videoUri = video.path.startsWith('file://')
          ? video.path
          : `file://${video.path}`;
        setLatestVideoPath(videoUri);

        setStatus('complete');
        setRecordingStartedAt(null);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      },
      onRecordingError: (error) => {
        console.error('[VideoRecorder] Recording error:', error);
        setStatus('idle');
        setRecordingStartedAt(null);
      },
    });
  }, [
    cameraRef,
    setStatus,
    setRecordingStartedAt,
    addSavedRecording,
    setLatestVideoPath,
    flushSensorLog,
    flushGPSTrack,
  ]);

  const stopRecording = useCallback(async () => {
    if (cameraRef.current == null) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await cameraRef.current.stopRecording();
  }, [cameraRef]);

  const logDetectionEvent = useCallback((event: DetectionEvent) => {
    detectionEventsRef.current.push(event);
  }, []);

  return { startRecording, stopRecording, logDetectionEvent };
}
