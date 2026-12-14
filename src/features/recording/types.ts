export type RecordingStatus =
  | 'orientation-gate'   // phone in portrait -- gate screen shown
  | 'idle'               // landscape, waiting for vehicle alignment
  | 'calibrating'        // alignment lock in progress (1.5s countdown)
  | 'countdown'          // 3-2-1 auto-countdown before recording
  | 'recording'          // actively recording
  | 'paused'
  | 'stopping'
  | 'complete';

export interface GPSPoint {
  latitude: number;
  longitude: number;
  altitude: number | null;
  accuracy: number;
  timestamp: number; // Unix ms
}

export interface SensorSample {
  timestamp: number; // Unix ms, relative to recording start
  accelerometer: { x: number; y: number; z: number };
  gyroscope: { x: number; y: number; z: number };
  /** Composite vibration magnitude: sqrt(ax²+ay²+az²) - 9.81 */
  vibrationMagnitude: number;
}

export interface DetectionEvent {
  timestamp: number; // Unix ms, relative to recording start
  confidence: number; // 0–1
  boundingBox: { left: number; top: number; right: number; bottom: number };
}

export interface RecordingMetadata {
  id: string;
  vehicleId: string | null;
  createdAt: string;              // ISO 8601
  durationSeconds: number;
  videoPath: string;              // local file:// URI
  sidecarPath: string;            // local file:// URI for this JSON
  resolution: { width: number; height: number };
  frameRate: number;
  videoStabilizationMode: string;
  gpsTrack: GPSPoint[];          // sampled at 1 Hz
  sensorLog: SensorSample[];     // sampled at 20 Hz
  detectionEvents: DetectionEvent[];
  peakVibrationMagnitude: number;
  averageVibrationMagnitude: number;
  deviceInfo: {
    platform: 'android' | 'ios';
    model: string;
    osVersion: string;
  };
  appVersion: string;
}

export interface SavedRecording {
  id: string;
  videoPath: string;
  sidecarPath: string;
  thumbnailPath: string | null;
  createdAt: string;
  durationSeconds: number;
  vehicleId: string | null;
}
