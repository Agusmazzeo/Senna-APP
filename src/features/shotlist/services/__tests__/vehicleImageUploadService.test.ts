import { uploadVehicleImage } from '../vehicleImageUploadService';

jest.mock('@shared/api', () => ({
  apiUpload: jest.fn(),
  apiFetch: jest.fn(),
  ApiError: class ApiError extends Error {
    status: number;
    body: unknown;
    constructor(status: number, body: unknown) {
      super(`API error ${status}`);
      this.status = status;
      this.body = body;
    }
  },
}));

const mockApiUpload = (require('@shared/api') as { apiUpload: jest.Mock }).apiUpload;

beforeEach(() => {
  mockApiUpload.mockReset();
});

describe('uploadVehicleImage', () => {
  it('calls apiUpload with correct path and FormData', async () => {
    mockApiUpload.mockResolvedValueOnce(undefined);

    await uploadVehicleImage('vehicle-123', 'front-34', 'file:///tmp/photo.jpg');

    expect(mockApiUpload).toHaveBeenCalledTimes(1);
    const [path, formData] = mockApiUpload.mock.calls[0] as [string, FormData];
    expect(path).toBe('/api/v1/my/vehicles/vehicle-123/images');
    expect(formData).toBeInstanceOf(FormData);
  });

  it('propagates errors from apiUpload', async () => {
    const { ApiError } = require('@shared/api') as {
      ApiError: new (s: number, b: unknown) => Error & { status: number };
    };
    mockApiUpload.mockRejectedValueOnce(new ApiError(413, { message: 'Too large' }));

    await expect(
      uploadVehicleImage('v-1', 'dashboard', 'file:///tmp/dash.jpg'),
    ).rejects.toMatchObject({ status: 413 });
  });
});
