import { useAuthStore } from '../authStore';

jest.mock('@shared/native-config/storage', () => ({
  storage: { getString: jest.fn(), set: jest.fn(), delete: jest.fn() },
}));

jest.mock('@shared/api/config', () => ({
  getSennaApiUrl: () => 'http://localhost:8080',
}));

global.fetch = jest.fn();

describe('authStore', () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null });
    jest.clearAllMocks();
  });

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

  describe('login', () => {
    it('stores token on success', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ token: 'jwt.token.here' }),
      });

      await useAuthStore.getState().login('user@example.com', 'password123');

      expect(useAuthStore.getState().token).toBe('jwt.token.here');
      expect(fetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/v1/auth/login',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ email: 'user@example.com', password: 'password123' }),
        }),
      );
    });

    it('throws LoginError with invalid_credentials on 401', async () => {
      (fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: async () => ({ error: 'invalid credentials' }),
      });

      await expect(
        useAuthStore.getState().login('user@example.com', 'wrongpass'),
      ).rejects.toMatchObject({ code: 'invalid_credentials' });

      expect(useAuthStore.getState().token).toBeNull();
    });

    it('throws LoginError with network_error on fetch failure', async () => {
      (fetch as jest.Mock).mockRejectedValueOnce(new Error('Network request failed'));

      await expect(
        useAuthStore.getState().login('user@example.com', 'password123'),
      ).rejects.toMatchObject({ code: 'network_error' });

      expect(useAuthStore.getState().token).toBeNull();
    });
  });
});
