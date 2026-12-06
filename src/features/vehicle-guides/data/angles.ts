import type { VehicleGuide } from '../types';

/**
 * Silhouette paths are simplified Skia SVG path strings.
 * Replace with actual vehicle outline data in Phase 2.
 * Paths assume a 400×300 (4:3) coordinate space — Skia scales to canvas.
 */
export const VEHICLE_GUIDES: Record<string, VehicleGuide> = {
  'front-34': {
    angle: 'front-34',
    label: 'Front 3/4',
    silhouettePath:
      'M 60 220 L 60 140 Q 80 90 140 80 L 260 80 Q 320 90 340 140 L 340 220 Z',
    aspectRatio: '4:3',
    instructions: 'Position the vehicle at a 45° angle. Front and driver side visible.',
  },
  'driver-side': {
    angle: 'driver-side',
    label: 'Driver Side',
    silhouettePath:
      'M 20 220 L 20 150 Q 50 80 120 70 L 280 70 Q 350 80 380 150 L 380 220 Z',
    aspectRatio: '4:3',
    instructions: 'Centre the full side profile. All four wheels visible.',
    overlayShape: {
      viewBox: { width: 1000, height: 400 },
      paths: [
        {
          d: 'M 105 290 L 85 285 C 75 280, 72 260, 78 235 L 92 185 C 98 168, 115 160, 145 155 L 255 142 L 365 82 C 395 68, 435 65, 515 65 C 595 65, 645 75, 715 135 L 855 158 C 895 165, 918 182, 924 215 L 930 258 C 932 276, 922 288, 902 290 L 835 290 A 68 68 0 0 0 699 290 L 301 290 A 68 68 0 0 0 165 290 Z',
          strokeWidth: 4,
        },
        {
          d: 'M 300 144 L 382 92 C 405 80, 445 78, 510 78 C 575 78, 615 86, 668 138 Z',
          strokeWidth: 2.5,
          opacity: 0.75,
        },
      ],
      circles: [
        { cx: 233, cy: 290, r: 54, strokeWidth: 3.5 },
        { cx: 233, cy: 290, r: 22, strokeWidth: 2, dashed: true },
        { cx: 767, cy: 290, r: 54, strokeWidth: 3.5 },
        { cx: 767, cy: 290, r: 22, strokeWidth: 2, dashed: true },
      ],
      lines: [
        { x1: 495, y1: 78, x2: 490, y2: 142, strokeWidth: 2.5, opacity: 0.75 },
        { x1: 40, y1: 340, x2: 960, y2: 340, strokeWidth: 2, opacity: 0.6, dashed: [12, 8] },
      ],
    },
  },
  'rear-34': {
    angle: 'rear-34',
    label: 'Rear 3/4',
    silhouettePath:
      'M 60 220 L 60 140 Q 80 90 140 80 L 260 80 Q 320 90 340 140 L 340 220 Z',
    aspectRatio: '4:3',
    instructions: 'Position the vehicle at a 45° angle. Rear and passenger side visible.',
  },
  'passenger-side': {
    angle: 'passenger-side',
    label: 'Passenger Side',
    silhouettePath:
      'M 20 220 L 20 150 Q 50 80 120 70 L 280 70 Q 350 80 380 150 L 380 220 Z',
    aspectRatio: '4:3',
    instructions: 'Mirror of driver side.',
  },
  'front-straight': {
    angle: 'front-straight',
    label: 'Front Straight',
    silhouettePath:
      'M 100 220 L 100 100 Q 120 70 200 65 Q 280 70 300 100 L 300 220 Z',
    aspectRatio: '4:3',
    instructions: 'Square-on front shot. Grille centred.',
  },
  'rear-straight': {
    angle: 'rear-straight',
    label: 'Rear Straight',
    silhouettePath:
      'M 100 220 L 100 100 Q 120 70 200 65 Q 280 70 300 100 L 300 220 Z',
    aspectRatio: '4:3',
    instructions: 'Square-on rear shot. Badge centred.',
  },
  'dashboard': {
    angle: 'dashboard',
    label: 'Dashboard',
    silhouettePath: 'M 40 260 L 40 60 L 360 60 L 360 260 Z',
    aspectRatio: '4:3',
    instructions: 'Shoot dashboard from driver seat. Instrument cluster visible.',
  },
  'odometer': {
    angle: 'odometer',
    label: 'Odometer',
    silhouettePath: 'M 100 240 L 100 80 L 300 80 L 300 240 Z',
    aspectRatio: '4:3',
    instructions: 'Fill frame with odometer reading. Ensure mileage is legible.',
  },
};
