import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useAuthStore } from '@store/authStore';
import { useRecordingStore } from '@store/recordingStore';
import { useVehicleStore } from '@store/vehicleStore';
import { useVideoUploadStore, type VideoUploadEntry } from '@store/videoUploadStore';
import MenuScreen from '../../../../../app/(app)/menu';
import { VehicleDetailScreen } from '../VehicleDetailScreen';

// What deletes a recording from the phone, and what must not. Real stores and runner;
// only the network, the files and the native views are replaced.

const mockDeleteFile = jest.fn();
const mockTransfer = jest.fn();
const mockComplete = jest.fn();
const mockDeleteVideo = jest.fn();
const mockDeleteVehicle = jest.fn();
const mockFetchVideo = jest.fn();

jest.mock('@features/recording/services/recordingFiles', () => ({
  deleteRecordingFile: (path: string | null) => { if (path) mockDeleteFile(path); },
}));
jest.mock('@features/recording/services/vehicleVideoUploadService', () => ({
  transferVideo: () => mockTransfer(),
  completeVideo: () => mockComplete(),
  isTemporaryUploadError: () => false,
  uploadErrorMessage: () => 'falló',
}));
jest.mock('@shared/api/client', () => ({
  apiFetch: () => mockFetchVideo(),
  ApiError: class extends Error { status = 404; },
}));
jest.mock('../../services/vehicleVideoService', () => ({
  deleteVideo: () => mockDeleteVideo(),
  canRetryProcessing: () => false,
  videoActionErrorMessage: () => 'falló',
}));
jest.mock('../../services/vehicleApiService', () => ({
  getVehicle: () => new Promise(() => {}),
  listMyVehicles: () => new Promise(() => {}),
  deleteVehicle: () => mockDeleteVehicle(),
}));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ id: 'car' }),
  useFocusEffect: () => {},
}));
jest.mock('@shared/ui', () => ({
  ...jest.requireActual('../../../../shared/ui/tokens'),
  ProgressRing: () => null, BottomNav: () => null, FilterTabs: () => null,
  SkeletonRow: () => null, StatusPill: () => null, DropdownBanner: () => null,
}));
jest.mock('@shared/ui/TrashIcon', () => ({ TrashIcon: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }));
jest.mock('react-native-gesture-handler', () => {
  const gesture: object = new Proxy({}, { get: () => () => gesture });
  return { Gesture: { Pan: () => gesture }, GestureDetector: ({ children }: { children: unknown }) => children };
});
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: require('react-native').View },
  useSharedValue: (value: number) => ({ value }),
  useAnimatedStyle: () => ({}),
}));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-image-picker', () => ({}));
jest.mock('expo-video', () => ({ useVideoPlayer: () => ({ addListener: () => ({ remove() {} }) }), VideoView: () => null }));
jest.mock('../LicensePlate', () => ({ LicensePlate: () => null }));
jest.mock('../SpinViewer', () => ({ SpinViewer: () => null }));
jest.mock('../SpinViewerFullscreen', () => ({ SpinViewerFullscreen: () => null }));
jest.mock('../VideoProcessingPanel', () => ({ VideoProcessingPanel: () => null }));
jest.mock('../../hooks/useVehicleImages', () => ({ useVehicleImages: () => ({ images: [], refetch: () => {} }) }));
jest.mock('../../hooks/useVehicle360Frames', () => ({ useVehicle360Frames: () => [] }));

const recording = {
  id: 'rec-1', videoPath: 'recordings/rec-1.mp4', sensorLogPath: 'recordings/rec-1.json',
  thumbnailPath: null, createdAt: '2027-01-02T00:00:00Z', durationSeconds: 39, vehicleId: 'car',
};
const entry = (changes: Partial<VideoUploadEntry>): VideoUploadEntry => ({
  vehicleId: 'car', videoPath: recording.videoPath, sensorLogPath: recording.sensorLogPath,
  durationSeconds: 39, state: 'queued', videoId: null, errorMessage: null, ...changes,
});
const serverVideo = { id: 'old', vehicle_id: 'car', status: 'uploaded', cdn_url: 'x', updated_at: '2027-01-02T00:00:00Z' };
const recordings = () => useRecordingStore.getState().savedRecordings;
const entries = () => useVideoUploadStore.getState().entries;

/** Presses the destructive button of the last confirmation */
async function confirm() {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)![2] as { style?: string; onPress?: () => void }[];
  await act(async () => { buttons.find((b) => b.style === 'destructive')!.onPress!(); });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockDeleteVideo.mockResolvedValue(undefined);
  mockFetchVideo.mockResolvedValue(serverVideo);
  useAuthStore.setState({ token: 'jwt' });
  useVehicleStore.setState({
    savedVehicles: [{ id: 'car', createdAt: 0 } as never], fetchFromApi: async () => {},
  });
  useRecordingStore.setState({ savedRecordings: [recording] });
  useVideoUploadStore.setState({ entries: [] });
});

describe('deleting the video on the server', () => {
  it.each([
    ['cancelled or never queued', null],
    ['queued', entry({ state: 'queued' })],
    ['uploading', entry({ state: 'uploading' })],
    ['confirming', entry({ state: 'confirming', videoId: 'vid-1' })],
    ['failed', entry({ state: 'failed', errorMessage: 'falló' })],
  ])('keeps a recording that is %s', async (_name, pending) => {
    useVideoUploadStore.setState({ entries: pending ? [pending] : [] });
    const view = render(<VehicleDetailScreen />);
    await act(async () => {});
    fireEvent.press(view.getByText('Eliminar'));
    mockFetchVideo.mockResolvedValue(null);
    await confirm();

    expect(mockDeleteVideo).toHaveBeenCalledTimes(1);
    expect(recordings()).toEqual([recording]);
    expect(entries()).toEqual(pending ? [pending] : []);
    expect(mockDeleteFile).not.toHaveBeenCalled();
    view.unmount();
  });

  it('lets a recording refused with a 409 upload afterwards', async () => {
    useVideoUploadStore.setState({ entries: [entry({ state: 'failed', errorMessage: 'ya tiene un video' })] });
    const view = render(<VehicleDetailScreen />);
    await act(async () => {});
    fireEvent.press(view.getByText('Eliminar'));
    mockFetchVideo.mockResolvedValue(null);
    await confirm();

    mockTransfer.mockResolvedValue('vid-1');
    mockComplete.mockResolvedValue({ ...serverVideo, id: 'vid-1' });
    await act(async () => { fireEvent.press(view.getByText('Reintentar')); });
    expect(entries()).toEqual([]);
    expect(recordings()).toEqual([]);
    view.getByText('Enviar para procesamiento');
    view.unmount();
  });
});

describe('deleting the recording itself', () => {
  beforeEach(() => mockFetchVideo.mockResolvedValue(null));

  it('removes its upload and files', async () => {
    useVideoUploadStore.setState({ entries: [entry({ state: 'failed', errorMessage: 'falló' })] });
    const view = render(<VehicleDetailScreen />);
    await act(async () => {});
    fireEvent.press(view.getByText('Eliminar grabación'));
    expect(recordings()).toHaveLength(1);
    await confirm();
    expect(entries()).toEqual([]);
    expect(recordings()).toEqual([]);
    expect(mockDeleteFile.mock.calls.flat()).toEqual([recording.videoPath, recording.sensorLogPath]);
    view.unmount();
  });

});

describe('recording again', () => {
  beforeEach(() => mockFetchVideo.mockResolvedValue(null));

  it('only opens the camera', async () => {
    const view = render(<VehicleDetailScreen />);
    await act(async () => {});
    fireEvent.press(view.getByText('Grabar de nuevo'));

    expect(router.push).toHaveBeenCalledWith({ pathname: '/(app)/record', params: { vehicleId: 'car' } });
    expect(recordings()).toEqual([recording]);
    expect(mockDeleteFile).not.toHaveBeenCalled();
    view.unmount();
  });

  it('is not what "Subir Video 360" does, so that keeps older recordings', async () => {
    const newer = { ...recording, id: 'rec-2', videoPath: 'recordings/rec-2.mp4', sensorLogPath: null };
    useRecordingStore.setState({ savedRecordings: [newer, recording] });
    mockTransfer.mockReturnValue(new Promise(() => {}));
    const view = render(<VehicleDetailScreen />);
    await act(async () => {});
    await act(async () => { fireEvent.press(view.getByText('Subir Video 360')); });

    expect(entries().map((e) => e.videoPath)).toEqual([newer.videoPath]);
    expect(recordings()).toEqual([newer, recording]);
    expect(mockDeleteFile).not.toHaveBeenCalled();
    view.unmount();
  });
});

describe('deleting the vehicle', () => {
  async function deleteVehicle() {
    const view = render(<MenuScreen />);
    // The swipe button has no text; the confirmation is what matters
    fireEvent.press(view.UNSAFE_getAllByProps({ activeOpacity: 0.75 })[0]!);
    await confirm();
    view.unmount();
  }

  it('removes its recordings once the server confirms', async () => {
    mockDeleteVehicle.mockResolvedValue(undefined);
    await deleteVehicle();
    expect(recordings()).toEqual([]);
  });

  it('keeps them when the server refuses', async () => {
    mockDeleteVehicle.mockRejectedValue(new Error('offline'));
    await deleteVehicle();
    expect(recordings()).toEqual([recording]);
    expect(mockDeleteFile).not.toHaveBeenCalled();
  });
});
