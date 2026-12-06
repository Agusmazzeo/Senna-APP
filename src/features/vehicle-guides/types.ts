export type VehicleAngle =
  | 'front-34'
  | 'driver-side'
  | 'rear-34'
  | 'passenger-side'
  | 'rear-straight'
  | 'front-straight'
  | 'dashboard'
  | 'odometer'
  | 'vin';

export interface OverlayPath {
  d: string;
  strokeWidth: number;
  opacity?: number;
}

export interface OverlayCircle {
  cx: number;
  cy: number;
  r: number;
  strokeWidth: number;
  opacity?: number;
  dashed?: boolean;
}

export interface OverlayLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  strokeWidth: number;
  opacity?: number;
  dashed?: [number, number];
}

export interface VehicleOverlayShape {
  viewBox: { width: number; height: number };
  paths: OverlayPath[];
  circles: OverlayCircle[];
  lines: OverlayLine[];
}

export interface VehicleGuide {
  angle: VehicleAngle;
  label: string;
  silhouettePath: string;
  overlayShape?: VehicleOverlayShape;
  aspectRatio: '4:3' | '1:1';
  instructions: string;
}
