import { renderHook } from '@testing-library/react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useWalkaroundTracker } from '../useWalkaroundTracker';

type Sample = { x: number; y: number; z: number; timestamp: number };
const mockListeners = { acc: new Set<(s: Sample) => void>(), gyro: new Set<(s: Sample) => void>() };

jest.mock('expo-sensors', () => {
  const sensor = (key: 'acc' | 'gyro') => ({
    setUpdateInterval: jest.fn(),
    addListener: (listener: (s: Sample) => void) => {
      mockListeners[key].add(listener);
      return { remove: () => mockListeners[key].delete(listener) };
    },
  });
  return { Accelerometer: sensor('acc'), Gyroscope: sensor('gyro') };
});
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Medium: 'medium' },
}));
jest.mock('react-native-reanimated', () => {
  const { useRef } = jest.requireActual('react');
  return { useSharedValue: (value: unknown) => useRef({ value }).current };
});

const rollDeg = { value: 0 } as SharedValue<number>;
const rad = (deg: number) => (deg * Math.PI) / 180;

function feed(rate: (t: number) => number, seconds: number) {
  for (let i = 0; i <= seconds * 50; i++) {
    const timestamp = 1000 + i / 50;
    mockListeners.acc.forEach((l) => l({ x: 1, y: 0, z: 0, timestamp }));
    mockListeners.gyro.forEach((l) => l({ x: rad(rate(i / 50)), y: 0, z: 0, timestamp }));
  }
}

describe('useWalkaroundTracker', () => {
  it('tracks the turn while recording, ignores shake, and resets when idle', () => {
    const { result, rerender } = renderHook(
      ({ status }: { status: string }) => useWalkaroundTracker(status, rollDeg),
      { initialProps: { status: 'countdown' } },
    );
    feed(() => 0, 1);

    rerender({ status: 'recording' });
    // 10 deg/s of walking plus strong shake that reverses the rotation.
    feed((t) => 10 + 20 * Math.sin(2 * Math.PI * 3 * t), 20);
    expect(result.current.maxAngleReachedSV.value).toBeGreaterThan(195);
    expect(result.current.maxAngleReachedSV.value).toBeLessThan(205);

    rerender({ status: 'idle' });
    expect(result.current.maxAngleReachedSV.value).toBe(0);
    expect(mockListeners.acc.size + mockListeners.gyro.size).toBe(0);
  });
});
