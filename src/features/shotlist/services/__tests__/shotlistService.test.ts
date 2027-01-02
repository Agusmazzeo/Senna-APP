import { fetchDefaultShotlist } from '../shotlistService';

jest.mock('@shared/api', () => ({
  apiFetch: jest.fn(),
  ApiError: class ApiError extends Error {
    status: number;
    body: unknown;
    constructor(status: number, body: unknown) { super(); this.status = status; this.body = body; }
  },
}));

const mockApiFetch = require('@shared/api').apiFetch as jest.Mock;

const fakeShotlist = {
  id: 'shotlist-uuid-1',
  name: 'Basic',
  slug: 'basic',
  items: [
    {
      id: 'item-uuid-1',
      slug: 'front-34',
      name: 'Front 3/4',
      description: 'Position the vehicle at a 45-degree angle.',
      avatar_cdn_url: 'https://cdn.example.com/shotlists/basic/front-34.jpg',
      display_order: 0,
      is_required: true,
    },
    {
      id: 'item-uuid-2',
      slug: 'driver-side',
      name: 'Driver Side',
      description: 'Full driver-side profile.',
      avatar_cdn_url: null,
      display_order: 1,
      is_required: true,
    },
  ],
};

beforeEach(() => {
  mockApiFetch.mockReset();
});

describe('fetchDefaultShotlist', () => {
  it('calls GET /api/v1/shotlists/default and returns the shotlist', async () => {
    mockApiFetch.mockResolvedValueOnce(fakeShotlist);

    const result = await fetchDefaultShotlist();

    expect(mockApiFetch).toHaveBeenCalledWith('/api/v1/shotlists/default');
    expect(result.id).toBe('shotlist-uuid-1');
    expect(result.name).toBe('Basic');
    expect(result.slug).toBe('basic');
    expect(result.items).toHaveLength(2);
    expect(result.items[0]!.slug).toBe('front-34');
    expect(result.items[0]!.is_required).toBe(true);
  });

  it('propagates ApiError on failure', async () => {
    const { ApiError } = require('@shared/api');
    mockApiFetch.mockRejectedValueOnce(new ApiError(404, { message: 'Not found' }));

    await expect(fetchDefaultShotlist()).rejects.toMatchObject({ status: 404 });
  });

  it('returns items with null avatar_cdn_url correctly', async () => {
    mockApiFetch.mockResolvedValueOnce(fakeShotlist);

    const result = await fetchDefaultShotlist();

    expect(result.items[1]!.avatar_cdn_url).toBeNull();
  });
});
