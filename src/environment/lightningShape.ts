/**
 * The channel of a flash as straight pieces, in radians: x aside, y above the horizon. A real one is crooked at every
 * scale, because it feels its way in short steps, each in a somewhat random direction, and it forks as it goes.
 */

/** What a flash shows: only light in the clouds, veins that crawl along below them, or a bolt down to the sea. */
export type Flash = 'sheet' | 'veins' | 'bolt';
export interface Piece {
  from: [number, number];
  to: [number, number];
  /** 1 in the trunk, less in every branch and towards its tip. */
  power: number;
  trunk: boolean;
  /** When the light gets here, from 0 to 1. */
  when: number;
}
type Point = [number, number];

/** Most pieces in one flash. */
export const MOST_PIECES = 900;
/** How far the middle of a stretch is pushed aside, as a share of its length: long ones less. And the shortest one. */
const CROOKED = { short: 0.3, long: 0.13 },
  LONG = 0.12,
  SHORTEST = 0.005;
/** Share of a bolt that still hides in the cloud it comes from. */
const HIDDEN = 0.3;
/** The least height of a branch above the horizon. Only the trunk of a bolt comes down. */
const ABOVE = 0.012;

export function growFlash(kind: 'veins' | 'bolt', chance: () => number, wide = 1): Piece[] {
  const between = (a: number, b: number) => a + chance() * (b - a);
  const pieces: Piece[] = [],
    /** Branches wait here, so that the trunk is whole before they use up the pieces. */
    branches: (() => void)[] = [];
  /** Bends the stretch from `a` to `b` in the middle, then both halves, and so on. */
  function crooked(a: Point, b: Point): Point[] {
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const length = Math.hypot(x, y);
    if (length < SHORTEST) return [b];
    const most = CROOKED.short + (CROOKED.long - CROOKED.short) * Math.min(1, length / LONG),
      push = most * (chance() + chance() - 1) * 1.6,
      middle: Point = [a[0] + x * between(0.4, 0.6) - y * push, a[1] + y * between(0.4, 0.6) + x * push];
    return [...crooked(a, middle), ...crooked(middle, b)];
  }
  /** `flat` squeezes what lies under the clouds, which is seen from the side. */
  function channel(a: Point, b: Point, power: number, depth: number, start: number, end: number, flat: number) {
    const points = [a, ...crooked(a, b)],
      last = points.length - 1,
      length = Math.hypot(b[0] - a[0], b[1] - a[1]),
      trunk = depth === 0;
    /** Veins dive into the cloud and come out again. */
    const dive = between(0, 6.3),
      dives = between(9, 16);
    let next = between(0.03, 0.12);
    for (let n = 0; n < last && pieces.length < MOST_PIECES; n++) {
      const share = n / last,
        when = start + (end - start) * share,
        from = points[n],
        to = points[n + 1];
      if (!trunk && to[1] < ABOVE) return;
      // A bolt keeps its strength down to the sea. All others run dry.
      const left = trunk && kind === 'bolt' ? 1 : 1 - 0.85 * share,
        out = Math.min(1, share / HIDDEN),
        seen = kind === 'veins' ? 0.62 + 0.38 * Math.sin(dive + dives * share) : trunk ? out * out * (3 - 2 * out) : 1;
      pieces.push({ from, to, power: power * left * seen, trunk, when });
      if (share < next || depth > 2 || length < 0.03) continue;
      next = share + (kind === 'veins' ? between(0.05, 0.13) : between(0.06, 0.18));
      const lean = (chance() < 0.5 ? -1 : 1) * between(0.35, 0.95),
        angle = Math.atan2((b[1] - a[1]) / flat, b[0] - a[0]) + lean,
        reach = length * (1 - 0.6 * share) * between(0.18, 0.5),
        tip: Point = [from[0] + Math.cos(angle) * reach, from[1] + Math.sin(angle) * reach * flat];
      const strength = power * left * between(0.3, 0.6);
      branches.push(() => channel(from, tip, strength, depth + 1, when, Math.min(1, when + 0.3), flat));
    }
  }
  if (kind === 'bolt') channel([between(-0.05, 0.05), between(0.38, 0.44)], [0, -0.002], 1, 0, 0, 1, 1);
  else
    // Arms to both sides, long and short, as the roots of a tree.
    for (const [side, far, strength] of [
      [-1, between(0.2, 0.32), 0.62],
      [1, between(0.2, 0.32), 0.62],
      [-1, between(0.07, 0.17), 0.4],
      [1, between(0.07, 0.17), 0.4],
    ])
      channel([0, 0], [side * wide * far, far * between(-0.3, 0.3)], strength * between(0.75, 1), 0, 0, 1, 0.45);
  // Each may add more to the end.
  for (const branch of branches) branch();
  return pieces;
}

/** Seconds from the bolt to its second stroke, and seconds in which veins spread. */
const AGAIN = 0.36,
  SPREADS = 0.32;
/** Seconds after which nothing is left of it. */
export const FLASH_LASTS = 1.7;

/**
 * How bright a flash is `age` seconds after it began. The second stroke of a bolt takes the trunk again and leaves the
 * branches dark. There are never more than two in a second: quicker flicker is unsafe for some players.
 */
export function flashLight(kind: 'veins' | 'bolt', age: number) {
  const gone = 1 - Math.min(1, Math.max(0, age / FLASH_LASTS)) ** 4;
  if (kind === 'veins') {
    const level = Math.exp(-3.4 * Math.max(0, age - SPREADS)) * gone;
    return { trunk: level, branches: level, reached: age / SPREADS };
  }
  const again = age < AGAIN ? 0 : 0.8 * Math.exp(-3.6 * (age - AGAIN));
  return {
    trunk: Math.max(Math.exp(-4 * age), again) * gone,
    branches: Math.exp(-6 * age) * gone,
    reached: age / 0.05,
  };
}
