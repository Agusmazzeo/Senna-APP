import { useEffect, useRef, useCallback } from 'react';
import * as Location from 'expo-location';
import { useRecordingStore } from '@store/index';
import type { GPSPoint } from '@features/recording';

export function useGPSLogger() {
  const status = useRecordingStore((s) => s.status);
  const bufferRef = useRef<GPSPoint[]>([]);
  const subscriptionRef = useRef<Location.LocationSubscription | null>(null);

  const isRecording = status === 'recording';

  useEffect(() => {
    if (!isRecording) {
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
      return;
    }

    bufferRef.current = [];

    Location.getForegroundPermissionsAsync().then(({ granted }) => {
      if (!granted) return;
      Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000, // 1 Hz
          distanceInterval: 0,
        },
        (location) => {
          const point: GPSPoint = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            altitude: location.coords.altitude,
            accuracy: location.coords.accuracy ?? 0,
            timestamp: location.timestamp,
          };
          bufferRef.current.push(point);
        },
      ).then((sub) => {
        subscriptionRef.current = sub;
      });
    });

    return () => {
      subscriptionRef.current?.remove();
      subscriptionRef.current = null;
    };
  }, [isRecording]);

  const flushGPSTrack = useCallback((): GPSPoint[] => {
    const points = [...bufferRef.current];
    bufferRef.current = [];
    return points;
  }, []);

  return { flushGPSTrack };
}
