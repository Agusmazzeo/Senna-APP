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

function mockResponse(items: ReturnType<typeof makeItem>[]) {
  mockCatalogGql.mockResolvedValue({
    listVehicleConfigurations: { items, total: items.length },
  });
}

beforeEach(() => mockCatalogGql.mockReset());

describe('catalogService', () => {
  it('COLORS and COLOR_HEX_MAP are static', () => {
    expect(COLORS.length).toBeGreaterThan(0);
    expect(typeof COLOR_HEX_MAP[COLORS[0] as string]).toBe('string');
  });

  it('fetchYears returns sorted unique years descending', async () => {
    mockResponse([
      makeItem({ year: 2022 }),
      makeItem({ year: 2024 }),
      makeItem({ year: 2024 }),
      makeItem({ year: 2023 }),
    ]);
    const years = await fetchYears();
    expect(years).toEqual([2024, 2023, 2022]);
  });

  it('fetchMakes returns sorted unique makes', async () => {
    mockResponse([
      makeItem({ make: 'Toyota' }),
      makeItem({ make: 'Honda' }),
      makeItem({ make: 'Toyota' }),
    ]);
    const makes = await fetchMakes(2024);
    expect(makes).toEqual(['Honda', 'Toyota']);
  });

  it('fetchModels returns sorted unique models', async () => {
    mockResponse([
      makeItem({ model: 'Corolla' }),
      makeItem({ model: 'Camry' }),
    ]);
    const models = await fetchModels('Toyota', 2024);
    expect(models).toEqual(['Camry', 'Corolla']);
  });

  it('fetchTrims returns sorted unique trims', async () => {
    mockResponse([
      makeItem({ trim: 'LE' }),
      makeItem({ trim: 'XLE' }),
      makeItem({ trim: 'LE' }),
    ]);
    const trims = await fetchTrims('Toyota', 'Corolla', 2024);
    expect(trims).toEqual(['LE', 'XLE']);
  });

  it('fetchVehicleConfiguration returns matching item with mapped types', async () => {
    const item = makeItem({ trim: 'LE' });
    mockResponse([item, makeItem({ trim: 'XLE' })]);
    const result = await fetchVehicleConfiguration('Toyota', 'Corolla', 'LE', 2024);
    expect(result?.trim).toBe('LE');
    expect(result?.id).toBe('1');
  });

  it('fetchVehicleConfiguration returns null when no match', async () => {
    mockResponse([makeItem({ trim: 'XLE' })]);
    const result = await fetchVehicleConfiguration('Toyota', 'Corolla', 'SE', 2024);
    expect(result).toBeNull();
  });
});
