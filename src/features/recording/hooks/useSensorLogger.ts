import { useEffect, useRef, useCallback } from 'react';
import { Accelerometer, Gyroscope } from 'expo-sensors';
import { useRecordingStore } from '@store/index';
import type { SensorSample } from '@features/recording';

const SAMPLE_INTERVAL_MS = 50; // 20 Hz
const GRAVITY = 9.81;

export function useSensorLogger() {
  const status = useRecordingStore((s) => s.status);
  const setLatestSensor = useRecordingStore((s) => s.setLatestSensor);
  const recordingStartedAt = useRecordingStore((s) => s.recordingStartedAt);

  // In-memory buffer — not stored in zustand (too many rapid updates)
  const bufferRef = useRef<SensorSample[]>([]);
  const latestAccRef = useRef({ x: 0, y: 0, z: 0 });
  const latestGyroRef = useRef({ x: 0, y: 0, z: 0 });

  const isRecording = status === 'recording';

  useEffect(() => {
    if (!isRecording) return;

    bufferRef.current = [];
    Accelerometer.setUpdateInterval(SAMPLE_INTERVAL_MS);
    Gyroscope.setUpdateInterval(SAMPLE_INTERVAL_MS);

    const accSub = Accelerometer.addListener(({ x, y, z }) => {
      latestAccRef.current = { x, y, z };
    });

    const gyroSub = Gyroscope.addListener(({ x, y, z }) => {
      latestGyroRef.current = { x, y, z };

      // Merge on gyro tick (same interval) — produces one sample per 50ms
      const acc = latestAccRef.current;
      const gyro = { x, y, z };
      const now = Date.now();
      const relativeTimestamp = recordingStartedAt != null ? now - recordingStartedAt : 0;

      // Vibration magnitude: total acceleration minus gravity (m/s²)
      const magnitude = Math.sqrt(acc.x ** 2 + acc.y ** 2 + acc.z ** 2) * GRAVITY - GRAVITY;
      const vibrationMagnitude = Math.max(0, magnitude);

      const sample: SensorSample = {
        timestamp: relativeTimestamp,
        accelerometer: acc,
        gyroscope: gyro,
        vibrationMagnitude,
      };

      bufferRef.current.push(sample);
      setLatestSensor(sample);
    });

    return () => {
      accSub.remove();
      gyroSub.remove();
    };
  }, [isRecording, recordingStartedAt, setLatestSensor]);

  /** Call after recording stops to drain the buffer */
  const flushSensorLog = useCallback((): SensorSample[] => {
    const samples = [...bufferRef.current];
    bufferRef.current = [];
    return samples;
  }, []);

  return { flushSensorLog };
}
