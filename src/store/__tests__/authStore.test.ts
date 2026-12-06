import { useAuthStore } from '../authStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

describe('authStore', () => {
  it('starts with null token', () => {
    expect(useAuthStore.getState().token).toBeNull();
  });

  it('setToken persists the token', () => {
    useAuthStore.getState().setToken('abc.def.ghi');
    expect(useAuthStore.getState().token).toBe('abc.def.ghi');
  });

  it('clearToken removes the token', () => {
    useAuthStore.getState().setToken('abc.def.ghi');
    useAuthStore.getState().clearToken();
    expect(useAuthStore.getState().token).toBeNull();
  });
});
