import { renderHook, waitFor } from '@testing-library/react-native';
import { useVehicleImages } from '../useVehicleImages';

jest.mock('../../services/vehicleApiService', () => ({
  getVehicleImages: jest.fn(),
}));

const { getVehicleImages } = require('../../services/vehicleApiService') as {
  getVehicleImages: jest.Mock;
};

const mockImage = {
  id: 'img-1', vehicle_id: 'v-1', cdn_url: 'https://cdn.example.com/img.jpg',
  image_type: 'exterior' as const, original_filename: 'front-34.jpg',
  display_order: 0, is_primary: true, created_at: '2026-12-21T00:00:00Z',
};

beforeEach(() => getVehicleImages.mockReset());

describe('useVehicleImages', () => {
  it('returns loading=true initially then images after fetch', async () => {
    getVehicleImages.mockResolvedValueOnce([mockImage]);
    const { result } = renderHook(() => useVehicleImages('v-1'));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.images).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it('sets error on API failure', async () => {
    getVehicleImages.mockRejectedValueOnce(new Error('Network error'));
    const { result } = renderHook(() => useVehicleImages('v-1'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).not.toBeNull();
    expect(result.current.images).toHaveLength(0);
  });

  it('does nothing when vehicleID is null', () => {
    const { result } = renderHook(() => useVehicleImages(null));
    expect(result.current.loading).toBe(false);
    expect(result.current.images).toHaveLength(0);
    expect(getVehicleImages).not.toHaveBeenCalled();
  });

  it('refetch re-calls the API', async () => {
    getVehicleImages.mockResolvedValue([mockImage]);
    const { result } = renderHook(() => useVehicleImages('v-1'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    getVehicleImages.mockClear();
    getVehicleImages.mockResolvedValueOnce([mockImage, { ...mockImage, id: 'img-2' }]);
    result.current.refetch();
    await waitFor(() => expect(result.current.images).toHaveLength(2));
  });
});
