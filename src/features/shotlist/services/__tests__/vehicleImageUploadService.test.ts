import { uploadVehicleImage } from '../vehicleImageUploadService';

const mockUploadAsync = jest.fn();

jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation((uri: string) => ({ uri })),
  UploadTask: jest.fn().mockImplementation((_file: unknown, _url: string, _opts: unknown) => ({
    uploadAsync: mockUploadAsync,
  })),
  UploadType: { MULTIPART: 1 },
}));

jest.mock('@shared/api/config', () => ({
  getSennaApiUrl: () => 'http://localhost:8000',
}));

jest.mock('@store/authStore', () => ({
  useAuthStore: { getState: () => ({ token: 'test-token' }) },
}));

import { UploadTask } from 'expo-file-system';
const MockUploadTask = UploadTask as jest.Mock;

beforeEach(() => {
  mockUploadAsync.mockReset();
  MockUploadTask.mockClear();
});

describe('uploadVehicleImage', () => {
  it('creates UploadTask with correct url and options', async () => {
    mockUploadAsync.mockResolvedValueOnce({ status: 200, body: '{}' });

    await uploadVehicleImage('vehicle-123', 'front-34', 'file:///tmp/photo.jpg');

    expect(MockUploadTask).toHaveBeenCalledTimes(1);
    const [, url, options] = MockUploadTask.mock.calls[0] as [unknown, string, Record<string, unknown>];
    expect(url).toBe('http://localhost:8000/api/v1/my/vehicles/vehicle-123/images');
    expect(options.fieldName).toBe('file');
  });

  it('normalizes a path without file:// prefix before upload', async () => {
    mockUploadAsync.mockResolvedValueOnce({ status: 200, body: '{}' });

    await uploadVehicleImage('vehicle-456', 'rear-34', '/data/user/0/cache/photo.jpg');

    const { File: MockFile } = require('expo-file-system') as { File: jest.Mock };
    const fileArg = MockFile.mock.calls[MockFile.mock.calls.length - 1]?.[0] as string;
    expect(fileArg).toBe('file:///data/user/0/cache/photo.jpg');
  });

  it.each([
    ['front-34', 'exterior'],
    ['driver-side', 'exterior'],
    ['rear-34', 'exterior'],
    ['passenger-side', 'exterior'],
    ['front-straight', 'exterior'],
    ['rear-straight', 'exterior'],
    ['dashboard', 'interior'],
    ['odometer', 'interior'],
  ])('maps slug "%s" to image_type "%s"', async (slug, expectedType) => {
    mockUploadAsync.mockResolvedValueOnce({ status: 200, body: '{}' });
    MockUploadTask.mockClear();

    await uploadVehicleImage('v-1', slug, 'file:///tmp/photo.jpg');

    const [, , options] = MockUploadTask.mock.calls[0] as [unknown, string, Record<string, unknown>];
    expect((options.parameters as Record<string, string>)['image_type']).toBe(expectedType);
  });

  it('throws when server returns a non-2xx status', async () => {
    mockUploadAsync.mockResolvedValueOnce({ status: 413, body: '{"message":"Too large"}' });

    await expect(
      uploadVehicleImage('v-1', 'dashboard', 'file:///tmp/dash.jpg'),
    ).rejects.toMatchObject({ status: 413 });
  });

  it('propagates network errors from uploadAsync', async () => {
    mockUploadAsync.mockRejectedValueOnce(new Error('Network request failed'));

    await expect(
      uploadVehicleImage('v-1', 'front-34', 'file:///tmp/photo.jpg'),
    ).rejects.toThrow('Network request failed');
  });

  it('passes shotlist_item_id in parameters when provided', async () => {
    mockUploadAsync.mockResolvedValueOnce({ status: 200, body: '{}' });

    await uploadVehicleImage('v-1', 'front-34', 'file:///tmp/photo.jpg', 'item-uuid-456');

    const [, , options] = MockUploadTask.mock.calls[0] as [unknown, string, Record<string, unknown>];
    expect((options.parameters as Record<string, string>)['shotlist_item_id']).toBe('item-uuid-456');
  });

  it('omits shotlist_item_id when not provided', async () => {
    mockUploadAsync.mockResolvedValueOnce({ status: 200, body: '{}' });

    await uploadVehicleImage('v-1', 'front-34', 'file:///tmp/photo.jpg');

    const [, , options] = MockUploadTask.mock.calls[0] as [unknown, string, Record<string, unknown>];
    expect('shotlist_item_id' in (options.parameters as Record<string, string>)).toBe(false);
  });
});
