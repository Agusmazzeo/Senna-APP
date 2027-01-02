import { createVehicle, listMyVehicles, getVehicle, getVehicleImages } from '../vehicleApiService';
import { toSavedVehicle } from '../../types';

jest.mock('@shared/api', () => ({
  apiFetch: jest.fn(),
  apiUpload: jest.fn(),
  ApiError: class ApiError extends Error {
    status: number; body: unknown;
    constructor(status: number, body: unknown) { super(`API error ${status}`); this.status = status; this.body = body; }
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
  interior_color: null,
  odometer: 45000,
  price: null,
  status_id: 1,
  listing_type_id: 2,
  created_at: '2026-12-06T00:00:00Z',
  updated_at: '2026-12-06T00:00:00Z',
  listing_type: 'INDIVIDUAL',
  status: 'AVAILABLE',
};

beforeEach(() => {
  mockApiFetch.mockReset();
});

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

  it('includes catalog_config when present in draft', async () => {
    const catalogConfig = {
      id: 'cfg-1',
      sourceCode: 'SC001',
      source: 'catalog-lite',
      country: 'DO',
      make: 'Toyota',
      model: 'Corolla',
      trim: 'LE',
      year: 2024,
      features: ['ABS', 'AC'],
      powertrain: { engineFuelType: 'gasoline', engineHp: 139 },
      body: { bodyStyle: 'sedan', doorCount: 4 },
    };

    mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
    await createVehicle({
      make: 'Toyota',
      model: 'Corolla',
      trim: 'LE',
      year: 2024,
      licensePlate: 'A123456',
      entryMethod: 'manual',
      catalogConfig,
    });

    const callBody = JSON.parse(mockApiFetch.mock.calls[0][1].body);
    expect(callBody.catalog_config).toBeDefined();
    expect(callBody.catalog_config.id).toBe('cfg-1');
    expect(callBody.catalog_config.powertrain.engineHp).toBe(139);
  });

  it('omits catalog_config when not in draft', async () => {
    mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
    await createVehicle({
      make: 'Honda',
      model: 'Civic',
      year: 2023,
      entryMethod: 'manual',
    });

    const callBody = JSON.parse(mockApiFetch.mock.calls[0][1].body);
    expect(callBody.catalog_config).toBeUndefined();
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

describe('toSavedVehicle', () => {
  it('maps catalog_config to catalogConfig when present', () => {
    const apiVehicleWithConfig = {
      ...fakeApiVehicle,
      catalog_config: {
        id: 'cfg-1',
        source_code: 'SC001',
        source: 'catalog-lite',
        country: 'DO',
        make: 'Toyota',
        model: 'Corolla',
        trim: 'XEI',
        year: 2022,
        description: 'Corolla XEI Automatic',
        features: ['ABS', 'AC'],
        powertrain: { engineFuelType: 'gasoline', engineHp: 139, transmissionType: 'automatic', drivetrain: 'FWD' },
        body: null,
        chassis: null,
        performance: null,
        manufacturing: null,
      },
    };
    const saved = toSavedVehicle(apiVehicleWithConfig);
    expect(saved.catalogConfig).toBeDefined();
    expect(saved.catalogConfig?.id).toBe('cfg-1');
    expect(saved.catalogConfig?.powertrain?.engineHp).toBe(139);
    expect(saved.catalogConfig?.description).toBe('Corolla XEI Automatic');
  });

  it('leaves catalogConfig undefined when catalog_config is absent', () => {
    const saved = toSavedVehicle(fakeApiVehicle);
    expect(saved.catalogConfig).toBeUndefined();
  });
});

describe('getVehicle', () => {
  it('calls GET /api/v1/my/vehicles/:id', async () => {
    mockApiFetch.mockResolvedValueOnce(fakeApiVehicle);
    const result = await getVehicle('uuid-123');
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/my/vehicles/uuid-123');
    expect(result.id).toBe('uuid-123');
  });

  it('propagates ApiError on failure', async () => {
    const { ApiError } = require('@shared/api');
    mockApiFetch.mockRejectedValueOnce(new ApiError(404, { message: 'Not found' }));
    await expect(getVehicle('bad-id')).rejects.toMatchObject({ status: 404 });
  });
});

describe('getVehicleImages', () => {
  it('calls GET /api/v1/vehicles/:id/images', async () => {
    mockApiFetch.mockResolvedValueOnce([]);
    await getVehicleImages('vehicle-123');
    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/vehicles/vehicle-123/images');
  });

  it('returns the array from the API', async () => {
    const mockImages = [
      { id: 'img-1', vehicle_id: 'vehicle-123', cdn_url: 'https://cdn.example.com/img.jpg',
        image_type: 'exterior', original_filename: 'front-34.jpg', display_order: 0,
        is_primary: true, created_at: '2026-12-21T00:00:00Z' },
    ];
    mockApiFetch.mockResolvedValueOnce(mockImages);
    const result = await getVehicleImages('vehicle-123');
    expect(result).toHaveLength(1);
    expect(result[0]!.cdn_url).toBe('https://cdn.example.com/img.jpg');
  });

  it('propagates API errors', async () => {
    mockApiFetch.mockRejectedValueOnce(new Error('Network error'));
    await expect(getVehicleImages('v-1')).rejects.toThrow('Network error');
  });
});
