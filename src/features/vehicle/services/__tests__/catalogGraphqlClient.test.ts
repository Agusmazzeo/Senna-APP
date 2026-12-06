import { catalogGql, CatalogGqlError } from '../catalogGraphqlClient';
import { useApiConfigStore } from '@store/apiConfigStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

const mockFetch = jest.fn();
global.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
  useApiConfigStore.setState({ catalogApiUrl: 'http://localhost:8000/graphql' });
});

describe('catalogGql', () => {
  it('sends POST with query and variables to configured URL', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ data: { result: 42 } }),
    });

    const data = await catalogGql<{ result: number }>('{ test }', { id: '1' });

    expect(mockFetch).toHaveBeenCalledWith('http://localhost:8000/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ test }', variables: { id: '1' } }),
    });
    expect(data).toEqual({ result: 42 });
  });

  it('uses the URL from apiConfigStore', async () => {
    useApiConfigStore.setState({ catalogApiUrl: 'https://cloud.catalog/graphql' });
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ data: {} }),
    });

    await catalogGql('{ test }');
    expect(mockFetch).toHaveBeenCalledWith(
      'https://cloud.catalog/graphql',
      expect.any(Object),
    );
  });

  it('throws CatalogGqlError on GraphQL errors', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        errors: [{ message: 'Field not found' }],
      }),
    });

    await expect(catalogGql('{ bad }')).rejects.toThrow(CatalogGqlError);
  });

  it('throws on HTTP error', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    });

    await expect(catalogGql('{ test }')).rejects.toThrow('Catalog API HTTP 500');
  });

  it('throws when data is missing', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });

    await expect(catalogGql('{ test }')).rejects.toThrow('Catalog API returned no data');
  });
});
