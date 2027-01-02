import { apiFetch, ApiError } from '../client';

// Minimal mock for authStore — no token unless a test sets one
let mockToken: string | null = null;
jest.mock('@store/authStore', () => ({
  useAuthStore: { getState: () => ({ token: mockToken }) },
}));

describe('apiFetch', () => {
  beforeEach(() => {
    mockToken = null;
    global.fetch = jest.fn();
  });

  it('throws ApiError on non-2xx response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: 'unauthorized' }),
    });
    await expect(apiFetch('/health')).rejects.toBeInstanceOf(ApiError);
  });

  it('returns parsed JSON on 2xx response', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' }),
    });
    const result = await apiFetch('/health');
    expect(result).toEqual({ status: 'ok' });
  });

  it('injects Authorization header when token exists', async () => {
    mockToken = 'test-jwt';
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({}),
    });
    await apiFetch('/health');
    expect((global.fetch as jest.Mock).mock.calls[0][1].headers['Authorization']).toBe('Bearer test-jwt');
  });
});
