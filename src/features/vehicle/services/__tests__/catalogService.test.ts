import {
  fetchYears,
  fetchMakes,
  fetchModels,
  fetchTrims,
  fetchVehicleConfiguration,
  COLORS,
  COLOR_HEX_MAP,
} from '../catalogService';
import { catalogGql } from '../catalogGraphqlClient';

jest.mock('../catalogGraphqlClient');

const mockCatalogGql = catalogGql as jest.MockedFunction<typeof catalogGql>;

function makeItem(overrides: Partial<{ make: string; model: string; trim: string; year: number }>) {
  return {
    id: '1',
    sourceCode: 'SC',
    source: 'test',
    country: 'DO',
    make: 'Toyota',
    model: 'Corolla',
    trim: 'LE',
    year: 2024,
    description: null,
    features: [],
    powertrain: null,
    body: null,
    chassis: null,
    performance: null,
    manufacturing: null,
    ...overrides,
  };
}

beforeEach(() => mockCatalogGql.mockReset());

describe('catalogService', () => {
  it('COLORS and COLOR_HEX_MAP are static', () => {
    expect(COLORS.length).toBeGreaterThan(0);
    expect(typeof COLOR_HEX_MAP[COLORS[0] as string]).toBe('string');
  });

  it('fetchYears returns years sorted descending', async () => {
    mockCatalogGql.mockResolvedValue({ availableYears: [2022, 2023, 2024] });
    const years = await fetchYears();
    expect(years).toEqual([2024, 2023, 2022]);
  });

  it('fetchYears passes country and source filters', async () => {
    mockCatalogGql.mockResolvedValue({ availableYears: [2024] });
    await fetchYears('AR', 'carbase');
    expect(mockCatalogGql).toHaveBeenCalledWith(
      expect.stringContaining('availableYears'),
      { country: 'AR', source: 'carbase' },
    );
  });

  it('fetchMakes returns makes from API', async () => {
    mockCatalogGql.mockResolvedValue({ availableMakes: ['Honda', 'Toyota'] });
    const makes = await fetchMakes(2024);
    expect(makes).toEqual(['Honda', 'Toyota']);
  });

  it('fetchMakes passes year, country, source', async () => {
    mockCatalogGql.mockResolvedValue({ availableMakes: ['Toyota'] });
    await fetchMakes(2024, 'AR', 'carbase');
    expect(mockCatalogGql).toHaveBeenCalledWith(
      expect.stringContaining('availableMakes'),
      { year: 2024, country: 'AR', source: 'carbase' },
    );
  });

  it('fetchModels returns models from API', async () => {
    mockCatalogGql.mockResolvedValue({ availableModels: ['Camry', 'Corolla'] });
    const models = await fetchModels(2024, 'Toyota');
    expect(models).toEqual(['Camry', 'Corolla']);
  });

  it('fetchModels passes year, make, country, source', async () => {
    mockCatalogGql.mockResolvedValue({ availableModels: ['Corolla'] });
    await fetchModels(2024, 'Toyota', 'AR', 'carbase');
    expect(mockCatalogGql).toHaveBeenCalledWith(
      expect.stringContaining('availableModels'),
      { year: 2024, make: 'Toyota', country: 'AR', source: 'carbase' },
    );
  });

  it('fetchTrims returns trims from API', async () => {
    mockCatalogGql.mockResolvedValue({ availableTrims: ['LE', 'XLE'] });
    const trims = await fetchTrims(2024, 'Toyota', 'Corolla');
    expect(trims).toEqual(['LE', 'XLE']);
  });

  it('fetchTrims passes year, make, model, country, source', async () => {
    mockCatalogGql.mockResolvedValue({ availableTrims: ['LE'] });
    await fetchTrims(2024, 'Toyota', 'Corolla', 'AR', 'carbase');
    expect(mockCatalogGql).toHaveBeenCalledWith(
      expect.stringContaining('availableTrims'),
      { year: 2024, make: 'Toyota', model: 'Corolla', country: 'AR', source: 'carbase' },
    );
  });

  it('fetchVehicleConfiguration returns matching item with mapped types', async () => {
    const item = makeItem({ trim: 'LE' });
    mockCatalogGql.mockResolvedValue({
      listVehicleConfigurations: { items: [item, makeItem({ trim: 'XLE' })], total: 2 },
    });
    const result = await fetchVehicleConfiguration('Toyota', 'Corolla', 'LE', 2024);
    expect(result?.trim).toBe('LE');
    expect(result?.id).toBe('1');
  });

  it('fetchVehicleConfiguration returns null when no match', async () => {
    mockCatalogGql.mockResolvedValue({
      listVehicleConfigurations: { items: [makeItem({ trim: 'XLE' })], total: 1 },
    });
    const result = await fetchVehicleConfiguration('Toyota', 'Corolla', 'SE', 2024);
    expect(result).toBeNull();
  });
});
