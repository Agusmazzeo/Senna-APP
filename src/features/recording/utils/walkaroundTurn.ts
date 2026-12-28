/** Pure math behind useWalkaroundTracker: how far the phone has turned around the car. */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** A full turn, shown to the operator as 100%. */
export const FULL_TURN_DEG = 360;
/** Recording stops here. The overlap lets the 360 tour close without a gap. */
export const AUTO_STOP_DEG = 380;

const RAD_TO_DEG = 180 / Math.PI;
const GRAVITY_TIME_CONSTANT_S = 0.5;
const MAX_SAMPLE_GAP_S = 0.5;

const MIN_BIAS_SAMPLES = 20;
/** Above these limits the phone was moving, so the average is not sensor bias. */
const MAX_BIAS_DEG_S = 2;
const MAX_STILL_STD_DEG_S = 2;

const ZERO: Vec3 = { x: 0, y: 0, z: 0 };
const AXES = ['x', 'y', 'z'] as const;

/** Average gyro reading (rad/s) while the phone was still, or zero if it was moving. */
export function estimateGyroBias(samples: Vec3[]): Vec3 {
  if (samples.length < MIN_BIAS_SAMPLES) return ZERO;

  const bias = { ...ZERO };
  for (const axis of AXES) {
    const mean = samples.reduce((sum, s) => sum + s[axis], 0) / samples.length;
    const variance = samples.reduce((sum, s) => sum + (s[axis] - mean) ** 2, 0) / samples.length;
    const isStill =
      Math.abs(mean) * RAD_TO_DEG <= MAX_BIAS_DEG_S &&
      Math.sqrt(variance) * RAD_TO_DEG <= MAX_STILL_STD_DEG_S;
    if (!isStill) return ZERO;
    bias[axis] = mean;
  }
  return bias;
}

/** Percentage of a full turn. Reaches 100 only when the turn is really complete. */
export function turnProgressPct(turnedDeg: number): number {
  'worklet';
  return Math.min(Math.floor((turnedDeg / 360) * 100), 100);
}

/**
 * Integrates signed rotation about the vertical (gravity) axis.
 *
 * Keeping the sign matters: hand shake and steps back cancel out instead of
 * counting as progress. Using gravity instead of one phone axis keeps the
 * angle right when the phone is tilted. Works in both walking directions.
 */
export class WalkaroundTurn {
  /** Furthest net turn from the start, in degrees. Never decreases. */
  maxTurnDeg = 0;
  /** Current signed turn rate, in deg/s. */
  rateDegS = 0;

  private netDeg = 0;
  private gravity: Vec3 | null = null;
  private lastGravityTime: number | null = null;
  private lastTime: number | null = null;

  constructor(private readonly bias: Vec3 = ZERO) {}

  /** Accelerometer reading in g, time in seconds. */
  addAcceleration(acc: Vec3, time: number): void {
    if (this.gravity == null || this.lastGravityTime == null) {
      if (Math.hypot(acc.x, acc.y, acc.z) < 0.5) return; // not a real reading yet
      this.gravity = { ...acc };
    } else {
      const dt = Math.max(0, time - this.lastGravityTime);
      const k = 1 - Math.exp(-dt / GRAVITY_TIME_CONSTANT_S);
      for (const axis of AXES) this.gravity[axis] += k * (acc[axis] - this.gravity[axis]);
    }
    this.lastGravityTime = time;
  }

  /** Gyroscope reading in rad/s, time in seconds. */
  addRotation(gyro: Vec3, time: number): void {
    const g = this.gravity;
    if (g == null) return;
    const norm = Math.hypot(g.x, g.y, g.z);
    if (norm === 0) return;

    const rate =
      (((gyro.x - this.bias.x) * g.x + (gyro.y - this.bias.y) * g.y + (gyro.z - this.bias.z) * g.z) /
        norm) *
      RAD_TO_DEG;

    if (this.lastTime != null) {
      const dt = Math.min(Math.max(0, time - this.lastTime), MAX_SAMPLE_GAP_S);
      this.netDeg += ((this.rateDegS + rate) / 2) * dt;
      this.maxTurnDeg = Math.max(this.maxTurnDeg, Math.abs(this.netDeg));
    }
    this.lastTime = time;
    this.rateDegS = rate;
  }
}
