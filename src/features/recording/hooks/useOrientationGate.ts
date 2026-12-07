import { useEffect } from 'react';
import { useDeviceOrientation } from './useDeviceOrientation';
import { useRecordingStore } from '@store/index';

/**
 * Sets RecordingStatus to 'orientation-gate' while the device is in portrait.
 * Resets to 'idle' when landscape is detected.
 * Must be mounted for the full lifetime of RecordScreen.
 */
export function useOrientationGate() {
  const orientation = useDeviceOrientation();
  const status = useRecordingStore((s) => s.status);
  const setStatus = useRecordingStore((s) => s.setStatus);
  const isLandscape = orientation !== 'portrait';

  useEffect(() => {
    // Only manage orientation-gate <-> idle; don't interrupt recording/countdown
    const isPreRecording =
      status === 'orientation-gate' || status === 'idle' || status === 'calibrating';
    if (!isPreRecording) return;

    if (!isLandscape) {
      setStatus('orientation-gate');
    } else if (status === 'orientation-gate') {
      setStatus('idle');
    }
  }, [isLandscape, status, setStatus]);

  return { isLandscape, orientation };
}
