import { useApiConfigStore } from '../apiConfigStore';
import { Config } from '../../../environments';

jest.mock('@shared/native-config/storage', () => ({
  storage: {
    getString: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('apiConfigStore', () => {
  beforeEach(() => {
    useApiConfigStore.setState(useApiConfigStore.getInitialState(), true);
  });

  it('has correct defaults', () => {
    const state = useApiConfigStore.getState();
    expect(state.sennaApiUrl).toBe(Config.apiBaseUrl);
    expect(state.catalogApiUrl).toBe(Config.catalogBaseUrl);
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
    expect(state.sennaApiUrl).toBe(Config.apiBaseUrl);
    expect(state.catalogApiUrl).toBe(Config.catalogBaseUrl);
  });
});
