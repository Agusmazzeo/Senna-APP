import { useApiConfigStore } from '../apiConfigStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: {
    getString: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('apiConfigStore', () => {
  beforeEach(() => {
    useApiConfigStore.setState({
      sennaApiUrl: 'http://localhost:8080',
      catalogApiUrl: 'http://localhost:8000/graphql',
    });
  });

  it('has correct defaults', () => {
    const state = useApiConfigStore.getState();
    expect(state.sennaApiUrl).toBe('http://localhost:8080');
    expect(state.catalogApiUrl).toBe('http://localhost:8000/graphql');
  });

  it('updates sennaApiUrl', () => {
    useApiConfigStore.getState().setSennaApiUrl('https://api.senna.cloud');
    expect(useApiConfigStore.getState().sennaApiUrl).toBe('https://api.senna.cloud');
  });

  it('updates catalogApiUrl', () => {
    useApiConfigStore.getState().setCatalogApiUrl('https://catalog.senna.cloud/graphql');
    expect(useApiConfigStore.getState().catalogApiUrl).toBe('https://catalog.senna.cloud/graphql');
  });

  it('resets to defaults', () => {
    useApiConfigStore.getState().setSennaApiUrl('https://custom.url');
    useApiConfigStore.getState().setCatalogApiUrl('https://custom.catalog');
    useApiConfigStore.getState().resetToDefaults();
    const state = useApiConfigStore.getState();
    expect(state.sennaApiUrl).toBe('http://localhost:8080');
    expect(state.catalogApiUrl).toBe('http://localhost:8000/graphql');
  });
});
