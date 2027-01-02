import { getSennaApiUrl } from '../config';
import { useApiConfigStore } from '@store/apiConfigStore';
import { Config } from '../../../../environments';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

describe('getSennaApiUrl', () => {
  it('returns the store value', () => {
    useApiConfigStore.setState({ sennaApiUrl: 'https://prod.api.com' });
    expect(getSennaApiUrl()).toBe('https://prod.api.com');
  });

  it('returns default when store is at defaults', () => {
    useApiConfigStore.getState().resetToDefaults();
    expect(getSennaApiUrl()).toBe(Config.apiBaseUrl);
  });
});
