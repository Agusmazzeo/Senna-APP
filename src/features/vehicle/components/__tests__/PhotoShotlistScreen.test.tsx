import React from 'react';
import { act, render, fireEvent, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { useCaptureSessionStore } from '@store/captureSessionStore';
import SessionUploadScreen from '../../../../../app/(app)/session-upload';
import { PhotoShotlistScreen } from '../PhotoShotlistScreen';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() } }));

jest.mock('@features/shotlist/hooks/useShotlist', () => ({
  useShotlist: jest.fn(),
}));

jest.mock('../../hooks/useVehicleImages', () => ({
  useVehicleImages: () => ({ images: [] }),
}));

jest.mock('@features/shotlist/services/vehicleImageUploadService', () => ({
  uploadVehicleImage: jest.fn(),
}));

// The @shared/ui barrel pulls in native modules; these screens need the tokens and a ring
jest.mock('@shared/ui', () => ({
  ...jest.requireActual('../../../../shared/ui/tokens'),
  ProgressRing: () => null,
}));

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const { useShotlist } = require('@features/shotlist/hooks/useShotlist') as {
  useShotlist: jest.Mock;
};
const { uploadVehicleImage } = require('@features/shotlist/services/vehicleImageUploadService') as {
  uploadVehicleImage: jest.Mock;
};

const fakeShotlist = {
  id: 'sl-1',
  name: 'Basic',
  slug: 'basic',
  items: [
    {
      id: 'i1', slug: 'front-34', name: 'Frente 3/4',
      description: 'Ángulo 45 grados', avatar_cdn_url: null,
      display_order: 0, is_required: true,
    },
    {
      id: 'i2', slug: 'driver-side', name: 'Lateral conductor',
      description: null, avatar_cdn_url: 'https://cdn.example.com/ds.jpg',
      display_order: 1, is_required: true,
    },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  useCaptureSessionStore.getState().clearSession();
});

function captureOnePhoto() {
  useCaptureSessionStore.getState().setVehicleID('v-123');
  useCaptureSessionStore.getState().setCapturedPhoto('front-34', 'file:///tmp/photo.jpg', 'i1');
}

describe('PhotoShotlistScreen', () => {
  it('renders shotlist items from API', () => {
    useShotlist.mockReturnValue({ shotlist: fakeShotlist, loading: false, error: null });
    const { getByText } = render(<PhotoShotlistScreen />);
    expect(getByText('Frente 3/4')).toBeTruthy();
    expect(getByText('Lateral conductor')).toBeTruthy();
    expect(getByText('0 / 2 completadas')).toBeTruthy();
  });

  it('shows loading state', () => {
    useShotlist.mockReturnValue({ shotlist: null, loading: true, error: null });
    const { getByText } = render(<PhotoShotlistScreen />);
    expect(getByText('Cargando lista de fotos...')).toBeTruthy();
  });

  it('shows error state with retry', () => {
    useShotlist.mockReturnValue({ shotlist: null, loading: false, error: new Error('Network fail') });
    const { getByText } = render(<PhotoShotlistScreen />);
    expect(getByText('No se pudo cargar la lista')).toBeTruthy();
    expect(getByText('Reintentar')).toBeTruthy();
  });

  it('goes to the upload screen on finish when photos are captured', () => {
    useShotlist.mockReturnValue({ shotlist: fakeShotlist, loading: false, error: null });
    captureOnePhoto();

    const { getByText } = render(<PhotoShotlistScreen />);
    fireEvent.press(getByText('Finalizar sesión'));

    expect(router.replace).toHaveBeenCalledWith('/(app)/session-upload');
    expect(useCaptureSessionStore.getState().capturedPhotos['front-34']).toBeDefined();
  });

  it('returns to the menu on finish when nothing was captured', () => {
    useShotlist.mockReturnValue({ shotlist: fakeShotlist, loading: false, error: null });

    const { getByText } = render(<PhotoShotlistScreen />);
    fireEvent.press(getByText('Finalizar sesión'));

    expect(router.replace).toHaveBeenCalledWith('/(app)/menu');
  });
});

describe('SessionUploadScreen', () => {
  // The screen animates and navigates on a timer
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('uploads the captured photos and moves on to the summary', async () => {
    uploadVehicleImage.mockResolvedValue(undefined);
    captureOnePhoto();

    const view = render(<SessionUploadScreen />);

    await waitFor(() => view.getByText('¡Listo!'));
    expect(uploadVehicleImage).toHaveBeenCalledWith(
      'v-123',
      'front-34',
      'file:///tmp/photo.jpg',
      'i1',
    );
    act(() => jest.advanceTimersByTime(2000));
    expect(router.replace).toHaveBeenCalledWith('/(app)/session-summary');
    view.unmount();
  });
});
