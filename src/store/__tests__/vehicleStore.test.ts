import { useVehicleStore } from '../vehicleStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(() => null), set: jest.fn() },
}));

jest.mock('@features/vehicle/services/vehicleApiService', () => ({
  listMyVehicles: jest.fn().mockResolvedValue([
    {
      id: 'uuid-789',
      make: 'Ford',
      model: 'Ranger',
      trim: 'XL',
      year: 2021,
      plate: 'AB001CD',
      vin: null,
      exterior_color: 'Negro',
      interior_color: null,
      odometer: 60000,
      price: null,
      status_id: 1,
      listing_type_id: 2,
      created_at: '2026-12-06T00:00:00Z',
      updated_at: '2026-12-06T00:00:00Z',
      listing_type: 'INDIVIDUAL',
      status: 'AVAILABLE',
    },
  ]),
}));

describe('vehicleStore.fetchFromApi', () => {
  it('populates savedVehicles from API response', async () => {
    await useVehicleStore.getState().fetchFromApi();
    const vehicles = useVehicleStore.getState().savedVehicles;
    expect(vehicles).toHaveLength(1);
    expect(vehicles[0]!.id).toBe('uuid-789');
    expect(vehicles[0]!.make).toBe('Ford');
  });
});
