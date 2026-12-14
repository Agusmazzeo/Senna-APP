export type LensType = 'wide' | 'ultraWide' | 'telephoto';

export type FlashMode = 'off' | 'on' | 'auto';

export interface CaptureResult {
  path: string;
  width: number;
  height: number;
  timestamp: number;
}
