import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { PhotoShotlistScreen } from '../PhotoShotlistScreen';

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn() };
jest.mock('expo-router', () => ({ router: mockRouter }));

jest.mock('@features/shotlist/hooks/useShotlist', () => ({
  useShotlist: jest.fn(),
}));

jest.mock('@features/shotlist/services/vehicleImageUploadService', () => ({
  uploadVehicleImage: jest.fn(),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    React.createElement(require('react-native').View, props, children),
}));

const { useShotlist } = require('@features/shotlist/hooks/useShotlist') as {
  useShotlist: jest.Mock;
};
const { uploadVehicleImage } = require('@features/shotlist/services/vehicleImageUploadService') as {
  uploadVehicleImage: jest.Mock;
};
const { useCaptureSessionStore } = require('@store/captureSessionStore') as {
  useCaptureSessionStore: ReturnType<typeof import('zustand').create>;
};

jest.mock('@store/index', () => ({
  ...jest.requireActual('@store/index'),
  useCaptureSessionStore: (...args: unknown[]) =>
    (useCaptureSessionStore as (...a: unknown[]) => unknown)(...args),
}));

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
  (useCaptureSessionStore as unknown as { getState: () => { clearSession: () => void } })
    .getState()
    .clearSession();
});

describe('PhotoShotlistScreen', () => {
  it('renders shotlist items from API', () => {
    useShotlist.mockReturnValue({ shotlist: fakeShotlist, loading: false, error: null });
    const { getByText } = render(<PhotoShotlistScreen />);
    expect(getByText('Frente 3/4')).toBeTruthy();
    expect(getByText('Lateral conductor')).toBeTruthy();
    expect(getByText('0/2')).toBeTruthy();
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

  it('calls uploadVehicleImage on finish when photos are captured', async () => {
    useShotlist.mockReturnValue({ shotlist: fakeShotlist, loading: false, error: null });
    uploadVehicleImage.mockResolvedValue(undefined);

    const store = (
      useCaptureSessionStore as unknown as {
        getState: () => {
          setVehicleID: (id: string) => void;
          setCapturedPhoto: (s: string, u: string) => void;
        };
      }
    ).getState();
    store.setVehicleID('v-123');
    store.setCapturedPhoto('front-34', 'file:///tmp/photo.jpg');

    const { getByText } = render(<PhotoShotlistScreen />);
    fireEvent.press(getByText('Finalizar y volver al menú'));

    await waitFor(() => {
      expect(uploadVehicleImage).toHaveBeenCalledWith(
        'v-123',
        'front-34',
        'file:///tmp/photo.jpg',
      );
    });
  });
});
