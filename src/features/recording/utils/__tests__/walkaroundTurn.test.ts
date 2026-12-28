import {
  AUTO_STOP_DEG,
  FULL_TURN_DEG,
  WalkaroundTurn,
  estimateGyroBias,
  turnProgressPct,
  type Vec3,
} from '../walkaroundTurn';
// Real recording, rows of [seconds, gyro x/y/z in rad/s, accelerometer x/y/z in g].
// Camera poses computed from its video show a turn of about 338 degrees.
import recording from './fixtures/walkaround338.json';

const rad = (deg: number) => (deg * Math.PI) / 180;
const LANDSCAPE: Vec3 = { x: 1, y: 0, z: 0 };

/** Feeds `rate(t)` deg/s about the vertical for `seconds`, at 50 Hz. */
function simulate(rate: (t: number) => number, seconds: number, up = LANDSCAPE, bias?: Vec3) {
  const turn = new WalkaroundTurn(bias);
  for (let i = 0; i <= seconds * 50; i++) {
    const t = i / 50;
    const w = rad(rate(t));
    turn.addAcceleration(up, t);
    turn.addRotation({ x: w * up.x, y: w * up.y, z: w * up.z }, t);
  }
  return turn;
}

describe('WalkaroundTurn', () => {
  it('does not report a full turn for a real recording that stopped short', () => {
    const turn = new WalkaroundTurn();
    for (const [t, gx, gy, gz, ax, ay, az] of recording as [
      number, number, number, number, number, number, number,
    ][]) {
      turn.addAcceleration({ x: ax, y: ay, z: az }, t);
      turn.addRotation({ x: gx, y: gy, z: gz }, t);
    }
    expect(turn.maxTurnDeg).toBeGreaterThan(330);
    expect(turn.maxTurnDeg).toBeLessThan(345);
    expect(turnProgressPct(turn.maxTurnDeg)).toBeLessThan(100);
  });

  it('ignores hand shake while standing still', () => {
    expect(simulate((t) => 20 * Math.sin(2 * Math.PI * 3 * t), 30).maxTurnDeg).toBeLessThan(5);
  });

  it('does not count walking back as progress', () => {
    // 100 deg forward, 50 back, 50 forward again.
    const turn = simulate((t) => (t < 10 ? 10 : t < 15 ? -10 : 10), 20);
    expect(turn.maxTurnDeg).toBeCloseTo(100, 0);
  });

  it.each([1, -1])('reaches the stop angle in direction %d', (direction) => {
    const turn = simulate(() => direction * 10, 38.5);
    expect(turn.maxTurnDeg).toBeGreaterThanOrEqual(AUTO_STOP_DEG);
  });

  it('measures the full turn when the phone is tilted', () => {
    const tilted = { x: Math.cos(rad(25)), y: 0, z: Math.sin(rad(25)) };
    expect(simulate(() => 10, 36, tilted).maxTurnDeg).toBeCloseTo(FULL_TURN_DEG, 0);
  });

  it('removes sensor bias', () => {
    const turn = simulate(() => 1, 30, LANDSCAPE, { x: rad(1), y: 0, z: 0 });
    expect(turn.maxTurnDeg).toBeCloseTo(0, 5);
  });

  it('waits for a gravity reading before counting', () => {
    const turn = new WalkaroundTurn();
    turn.addRotation({ x: 1, y: 0, z: 0 }, 0);
    turn.addRotation({ x: 1, y: 0, z: 0 }, 1);
    expect(turn.maxTurnDeg).toBe(0);
  });
});

describe('estimateGyroBias', () => {
  const repeat = (sample: (i: number) => Vec3) => Array.from({ length: 60 }, (_, i) => sample(i));

  it('averages a still phone', () => {
    const bias = estimateGyroBias(repeat(() => ({ x: rad(0.5), y: 0, z: rad(-0.3) })));
    expect(bias.x).toBeCloseTo(rad(0.5));
    expect(bias.z).toBeCloseTo(rad(-0.3));
  });

  it('returns zero when the operator was already walking or shaking', () => {
    const zero = { x: 0, y: 0, z: 0 };
    expect(estimateGyroBias(repeat(() => ({ x: rad(10), y: 0, z: 0 })))).toEqual(zero);
    expect(estimateGyroBias(repeat((i) => ({ x: rad(i % 2 ? 8 : -8), y: 0, z: 0 })))).toEqual(zero);
  });

  it('returns zero with too few samples', () => {
    expect(estimateGyroBias([{ x: 0.01, y: 0, z: 0 }])).toEqual({ x: 0, y: 0, z: 0 });
  });
});

describe('turnProgressPct', () => {
  it('shows 100 only for a complete turn and never more', () => {
    expect(turnProgressPct(359.9)).toBe(99);
    expect(turnProgressPct(360)).toBe(100);
    expect(turnProgressPct(AUTO_STOP_DEG)).toBe(100);
  });
});
