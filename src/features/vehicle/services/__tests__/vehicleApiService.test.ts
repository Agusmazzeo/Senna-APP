import { createVehicle, listMyVehicles } from '../vehicleApiService';

jest.mock('@shared/api', () => ({
  apiFetch: jest.fn(),
  ApiError: class ApiError extends Error {
    constructor(public status: number, public body: unknown) { super(); }
  },
}));

const mockApiFetch = require('@shared/api').apiFetch as jest.Mock;

const fakeApiVehicle = {
  id: 'uuid-123',
  make: 'Toyota',
  model: 'Corolla',
  trim: 'XEI',
  year: 2022,
  plate: 'AA123BB',
  vin: null,
  exterior_color: 'Blanco',
  odometer: 45000,
  status_id: 1,
  listing_type_id: 2,
  created_at: '2026-12-06T00:00:00Z',
  listing_type: 'INDIVIDUAL',
  status: 'AVAILABLE',
};

describe('createVehicle', () => {
  it('calls POST /api/v1/my/vehicles with mapped fields', async () => {
    mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
    const result = await createVehicle({
      make: 'Toyota',
      model: 'Corolla',
      trim: 'XEI',
      year: 2022,
      licensePlate: 'AA123BB',
      color: 'Blanco',
      odometer: 45000,
      entryMethod: 'manual',
    });
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/my/vehicles', expect.objectContaining({
      method: 'POST',
      body: expect.stringContaining('"plate":"AA123BB"'),
    }));
    expect(result.id).toBe('uuid-123');
  });
});

describe('listMyVehicles', () => {
  it('calls GET /api/v1/my/vehicles', async () => {
    mockApiFetch.mockResolvedValueOnce([fakeApiVehicle]);
    const result = await listMyVehicles();
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/my/vehicles');
    expect(result).toHaveLength(1);
  });
});
