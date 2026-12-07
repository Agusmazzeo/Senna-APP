import { useEffect, useRef, useCallback } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import { useRecordingStore } from '@store/index';

const LOCK_DURATION_MS = 1500;
const MIN_BBOX_RATIO = 0.60;
const MAX_BBOX_RATIO = 0.75;
const CENTER_TOLERANCE = 0.12; // +-12% of screen width
const MAX_ROLL_DEG = 3.0;

interface Params {
  /** [left, top, right, bottom, confidence] normalized 0-1 */
  detectionBBox: SharedValue<[number, number, number, number, number]>;
  rollDeg: SharedValue<number>;
}

export function useAlignmentLock({ detectionBBox, rollDeg }: Params) {
  const status = useRecordingStore((s) => s.status);
  const setStatus = useRecordingStore((s) => s.setStatus);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLockedRef = useRef(false);

  const checkAlignment = useCallback(() => {
    const [left, , right, , confidence] = detectionBBox.value;
    if (confidence < 0.45) return false;

    // bbox values are normalized 0-1 (fraction of screen width/height)
    const bboxWidthRatio = right - left;
    const bboxCenterX = (left + right) / 2;
    const centerOffset = Math.abs(bboxCenterX - 0.5);
    const roll = Math.abs(rollDeg.value);

    return (
      bboxWidthRatio >= MIN_BBOX_RATIO &&
      bboxWidthRatio <= MAX_BBOX_RATIO &&
      centerOffset <= CENTER_TOLERANCE &&
      roll <= MAX_ROLL_DEG
    );
  }, [detectionBBox, rollDeg]);

  useEffect(() => {
    if (status !== 'idle' && status !== 'calibrating') return;

    const intervalId = setInterval(() => {
      const aligned = checkAlignment();

      if (aligned && !isLockedRef.current) {
        if (lockTimerRef.current == null) {
          // Start the 1.5s lock timer
          setStatus('calibrating');
          lockTimerRef.current = setTimeout(() => {
            isLockedRef.current = true;
            setStatus('countdown');
            lockTimerRef.current = null;
          }, LOCK_DURATION_MS);
        }
      } else if (!aligned) {
        // Reset if alignment breaks
        if (lockTimerRef.current != null) {
          clearTimeout(lockTimerRef.current);
          lockTimerRef.current = null;
        }
        isLockedRef.current = false;
        if (status === 'calibrating') setStatus('idle');
      }
    }, 100); // check at 10 Hz

    return () => {
      clearInterval(intervalId);
      if (lockTimerRef.current != null) {
        clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
      isLockedRef.current = false;
    };
  }, [status, setStatus, checkAlignment]);
}
