import React from 'react';
import { act, render, renderHook } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useRecordingStore } from '@store/recordingStore';
import { useVideoUploadStore, type VideoUploadEntry } from '@store/videoUploadStore';
import { useVideoRecorder } from '../../hooks/useVideoRecorder';
import { RecordScreen } from '../RecordScreen';

// When a finished recording replaces the previous one. Real stores, runner, recorder and
// completion effect; the camera, sensors and files are replaced. Nobody is logged in, so the
// queue does not move.

const mockDeleteFile = jest.fn();

jest.mock('../../services/recordingFiles', () => ({
  deleteRecordingFile: (path: string | null) => { if (path) mockDeleteFile(path); },
  storeRecording: (id: string) => ({ videoPath: `recordings/${id}.mp4`, sensorLogPath: null }),
}));
jest.mock('../../services/vehicleVideoUploadService', () => ({}));
jest.mock('@shared/api/client', () => ({ apiFetch: jest.fn(), ApiError: class extends Error {} }));
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(),
}));
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(), notificationAsync: jest.fn(),
  ImpactFeedbackStyle: {}, NotificationFeedbackType: {},
}));
jest.mock('../../hooks/useSensorLogger', () => ({ useSensorLogger: () => ({ flushSensorLog: () => [] }) }));
jest.mock('../../hooks/useGPSLogger', () => ({ useGPSLogger: () => ({ flushGPSTrack: () => [] }) }));
jest.mock('../../utils/buildRecordingMetadata', () => ({
  buildRecordingMetadata: () => ({ id: 'new', createdAt: '2027-01-02T00:00:00Z' }),
}));
// Without a camera device the screen renders nothing, but its effects still run
jest.mock('@features/camera/hooks/useCameraControls', () => ({
  useCameraControls: () => ({ device: null, zoom: 1, setZoom: () => {} }),
}));
jest.mock('react-native-vision-camera', () => ({ Camera: () => null }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { createAnimatedComponent: (c: unknown) => c, View: () => null },
  useSharedValue: (value: unknown) => ({ value }),
  useAnimatedProps: () => ({}),
  useAnimatedStyle: () => ({}),
  useAnimatedReaction: () => {},
  withSpring: (v: unknown) => v,
  withTiming: (v: unknown) => v,
  runOnJS: (f: unknown) => f,
}));
jest.mock('react-native-gesture-handler', () => {
  const gesture: object = new Proxy({}, { get: () => () => gesture });
  return { Gesture: { Tap: () => gesture, Simultaneous: () => gesture }, GestureDetector: () => null };
});
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({}) }));
jest.mock('../../hooks/useVehicleDetection', () => ({ useVehicleDetection: () => ({}) }));
jest.mock('../../hooks/useTouchFocus', () => ({ useTouchFocus: () => ({}) }));
jest.mock('../../hooks/usePinchZoom', () => ({ usePinchZoom: () => ({ zoom: { value: 1 } }) }));
jest.mock('../../hooks/useOrientationGate', () => ({ useOrientationGate: () => ({}) }));
jest.mock('../../hooks/useRollAngle', () => ({ useRollAngle: () => ({}) }));
jest.mock('../../hooks/useAlignmentLock', () => ({ useAlignmentLock: () => ({}) }));
jest.mock('../../hooks/useWalkaroundTracker', () => ({ useWalkaroundTracker: () => ({}) }));
jest.mock('../RecordingOverlay', () => ({}));
jest.mock('../CameraSettingsPanel', () => ({}));
jest.mock('../OrientationGateOverlay', () => ({}));
jest.mock('../CalibrationOverlay', () => ({}));
jest.mock('../CountdownRingOverlay', () => ({}));
jest.mock('../TopDownRadarHUD', () => ({}));

const saved = (id: string, vehicleId: string | null) => ({
  id, videoPath: `recordings/${id}.mp4`, sensorLogPath: `recordings/${id}.json`,
  thumbnailPath: null, createdAt: '2027-01-01T00:00:00Z', durationSeconds: 39, vehicleId,
});
const upload = (id: string, vehicleId: string): VideoUploadEntry => ({
  vehicleId, videoPath: `recordings/${id}.mp4`, sensorLogPath: `recordings/${id}.json`,
  durationSeconds: 39, state: 'failed', videoId: null, errorMessage: 'x',
});
const before = [saved('old', 'car'), saved('other', 'truck'), saved('loose', null)];
const uploads = [upload('old', 'car'), upload('other', 'truck')];
const ids = () => useRecordingStore.getState().savedRecordings.map((r) => r.id);
const queued = () => useVideoUploadStore.getState().entries.map((e) => e.videoPath);

/** Starts a recording for the vehicle and returns what the camera would call */
function record(vehicleId: string) {
  const startRecording = jest.fn();
  const camera = { current: { startRecording } as never };
  const { result } = renderHook(() => useVideoRecorder(camera, vehicleId));
  act(() => result.current.startRecording());
  return startRecording.mock.calls[0]![0] as {
    onRecordingFinished: (video: { path: string }) => Promise<void>;
    onRecordingError: (error: Error) => void;
  };
}

function open(vehicleId: string) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ vehicleId });
  return render(<RecordScreen />);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  useRecordingStore.setState({ status: 'idle', latestVideoPath: null, savedRecordings: before });
  useVideoUploadStore.setState({ entries: uploads });
});

it('keeps the old recording while the new one is being recorded', () => {
  open('car');
  record('car');
  expect(ids()).toEqual(['old', 'other', 'loose']);
  expect(queued()).toEqual(uploads.map((e) => e.videoPath));
  expect(mockDeleteFile).not.toHaveBeenCalled();
});

it('keeps it when the recording fails', () => {
  open('car');
  const camera = record('car');
  act(() => camera.onRecordingError(new Error('camera')));
  expect(ids()).toEqual(['old', 'other', 'loose']);
  expect(queued()).toEqual(uploads.map((e) => e.videoPath));
  expect(mockDeleteFile).not.toHaveBeenCalled();
});

it('replaces it once the new one is saved and queued', async () => {
  open('car');
  const camera = record('car');
  await act(() => camera.onRecordingFinished({ path: '/cache/new.mp4' }));
  expect(ids()).toEqual(['new', 'other', 'loose']);
  expect(queued()).toEqual(['recordings/other.mp4', 'recordings/new.mp4']);
  expect(mockDeleteFile.mock.calls.flat()).toEqual(['recordings/old.mp4', 'recordings/old.json']);
  expect(router.replace).toHaveBeenCalledWith({ pathname: '/(app)/vehicle-detail', params: { id: 'car' } });
});

it('only touches its own vehicle when it completes late, on another screen', async () => {
  const camera = record('car');
  await act(() => camera.onRecordingFinished({ path: '/cache/new.mp4' }));
  open('truck');
  expect(ids()).toEqual(['new', 'other', 'loose']);
  expect(queued()).toEqual(['recordings/other.mp4', 'recordings/new.mp4']);
  expect(mockDeleteFile.mock.calls.flat()).toEqual(['recordings/old.mp4', 'recordings/old.json']);
});
