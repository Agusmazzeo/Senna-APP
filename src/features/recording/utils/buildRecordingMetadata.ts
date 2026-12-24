import { Platform } from 'react-native';
import * as Device from 'expo-device';
import type { RecordingMetadata, SensorSample, GPSPoint, DetectionEvent } from '@features/recording';

interface BuildParams {
  videoPath: string;
  durationSeconds: number;
  startedAt: number;
  sensorLog: SensorSample[];
  gpsTrack: GPSPoint[];
  detectionEvents: DetectionEvent[];
  vehicleId?: string | null;
}

export function buildRecordingMetadata(params: BuildParams): RecordingMetadata {
  const { videoPath, durationSeconds, startedAt, sensorLog, gpsTrack, detectionEvents } = params;

  const id = `rec-${startedAt}`;
  // Sidecar path: same directory as video, same name, .json extension
  const videoBasePath = videoPath.replace(/\.[^.]+$/, '');
  const sidecarPath = `${videoBasePath}_metadata.json`;

  const vibrationValues = sensorLog.map((s) => s.vibrationMagnitude);
  const peakVibrationMagnitude =
    vibrationValues.length > 0 ? Math.max(...vibrationValues) : 0;
  const averageVibrationMagnitude =
    vibrationValues.length > 0
      ? vibrationValues.reduce((a, b) => a + b, 0) / vibrationValues.length
      : 0;

  return {
    id,
    vehicleId: params.vehicleId ?? null,
    createdAt: new Date(startedAt).toISOString(),
    durationSeconds,
    videoPath: `file://${videoPath}`,
    sidecarPath: `file://${sidecarPath}`,
    // Resolution and frameRate will be populated from CameraFormat in RecordScreen
    // Defaults here; overridden by caller if format info is available
    resolution: { width: 1920, height: 1080 },
    frameRate: 30,
    videoStabilizationMode: 'cinematic-extended',
    gpsTrack,
    sensorLog,
    detectionEvents,
    peakVibrationMagnitude,
    averageVibrationMagnitude,
    deviceInfo: {
      platform: Platform.OS as 'android' | 'ios',
      model: Device.modelName ?? 'unknown',
      osVersion: `${Platform.Version}`,
    },
    appVersion: '0.1.0-poc',
  };
}
