import { act } from 'react';
import { useCaptureSessionStore } from '../captureSessionStore';

beforeEach(() => {
  act(() => { useCaptureSessionStore.getState().clearSession(); });
});

describe('captureSessionStore', () => {
  it('setCapturedPhoto stores uri and capturedAt timestamp', () => {
    const before = Date.now();
    act(() => {
      useCaptureSessionStore.getState().setCapturedPhoto('front-34', 'file:///tmp/photo.jpg');
    });
    const after = Date.now();
    const photo = useCaptureSessionStore.getState().capturedPhotos['front-34'];
    expect(photo).toBeDefined();
    expect(photo!.uri).toBe('file:///tmp/photo.jpg');
    expect(photo!.capturedAt).toBeGreaterThanOrEqual(before);
    expect(photo!.capturedAt).toBeLessThanOrEqual(after);
  });

  it('clearSession resets capturedPhotos', () => {
    act(() => {
      useCaptureSessionStore.getState().setCapturedPhoto('front-34', 'file:///tmp/photo.jpg');
    });
    act(() => { useCaptureSessionStore.getState().clearSession(); });
    expect(Object.keys(useCaptureSessionStore.getState().capturedPhotos)).toHaveLength(0);
  });
});
