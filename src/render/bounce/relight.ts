import { DIRECTIONS, march, sidesOf, SEA, SKY, type Field } from './field.ts';

type Rgb = readonly [number, number, number];
/** The light on the town. `up` and `down` are what an open wall gets from above and from below. */
export interface Light {
  direction: Rgb;
  sun: Rgb;
  up: Rgb;
  down: Rgb;
}
/**
 * Numbers kept for each block: the light that arrives there, and how much more of it comes from +x, +y
 * and +z than from the other side. Each of the four is red, green and blue.
 */
export const PER_BLOCK = 12;
/** Times light is passed on between walls at the start, and when only the time of day has moved on. */
const ROUNDS = 4,
  LATER = 1;
/** Blocks inside walls, and in the open far from any surface, take the light of their neighbours. */
const SPREAD = 3;

/** The light in the open, exactly that of the hemisphere light of Three.js. */
function openLight({ up, down }: Light) {
  const open = new Float32Array(PER_BLOCK);
  for (let k = 0; k < 3; k++) {
    open[k] = (up[k] + down[k]) / 2;
    open[6 + k] = (up[k] - down[k]) / 4;
  }
  return open;
}

/** Works out the light at every block. `last` is the result for the same field a little earlier. */
export function relight(field: Field, light: Light, last?: Float32Array): Float32Array {
  const { size, kind, paint, surfaces, air, hits } = field,
    count = kind.length,
    sides = sidesOf(size),
    open = openLight(light),
    rays = DIRECTIONS.length,
    { direction, sun, up, down } = light;
  // The sun on each side of each surface. Only three sides can face it.
  const shine = new Float32Array(6 * count);
  for (const at of surfaces)
    for (let axis = 0; axis < 3; axis++) {
      const facing = Math.abs(direction[axis]),
        side = 2 * axis + Number(direction[axis] > 0);
      if (facing > 0.01 && !kind[at + sides[side]] && march(field, at + sides[side], direction) === SKY)
        shine[6 * at + side] = facing;
    }
  let from = last;
  if (!from) {
    from = new Float32Array(PER_BLOCK * count);
    for (let at = 0; at < count; at++) from.set(open, PER_BLOCK * at);
  }
  const glow = new Float32Array(18 * count);
  /** Light a side sends back: its paint times what falls on it. */
  const glowing = (source: Float32Array) => {
    const passOn = (at: number, side: number) => {
      const next = at + sides[side],
        axis = side >> 1,
        way = side % 2 ? 2 : -2;
      if (kind[next]) return;
      for (let k = 0; k < 3; k++) {
        const falls = Math.max(0, source[PER_BLOCK * next + k] + way * source[PER_BLOCK * next + 3 + 3 * axis + k]);
        glow[18 * at + 3 * side + k] =
          kind[at] === 3
            ? // The sea looks as it does in the open, only darker where less of the sky reaches it.
              down[k] * Math.min(1, falls / Math.max(1e-4, up[k]))
            : paint[3 * at + k] * (falls + shine[6 * at + side] * sun[k]);
      }
    };
    for (const at of surfaces) for (let side = 0; side < 6; side++) passOn(at, side);
    const [X, Y, Z] = size;
    for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) passOn(x + X * Y * z, 3);
  };
  let out = from;
  for (let round = last ? LATER : ROUNDS; round > 0; round--) {
    glowing(out);
    const next = new Float32Array(PER_BLOCK * count);
    for (let i = 0; i < air.length; i++) {
      const to = PER_BLOCK * air[i];
      for (let r = 0; r < rays; r++) {
        const hit = hits[i * rays + r],
          d = DIRECTIONS[r];
        for (let k = 0; k < 3; k++) {
          const seen = (hit === SKY ? up[k] : hit === SEA ? down[k] : glow[3 * hit + k]) / rays;
          next[to + k] += seen;
          next[to + 3 + k] += seen * d[0];
          next[to + 6 + k] += seen * d[1];
          next[to + 9 + k] += seen * d[2];
        }
      }
    }
    out = next;
    spread(field, out, open);
  }
  return out;
}

/** Fills the blocks no ray was sent from. */
function spread({ size, kind, air }: Field, out: Float32Array, open: Float32Array) {
  const [X, Y, Z] = size,
    sides = sidesOf(size),
    count = kind.length,
    known = new Uint8Array(count);
  for (const at of air) known[at] = 1;
  let rim = Array.from(air);
  for (let pass = 0; pass < SPREAD; pass++) {
    const found: number[] = [];
    for (const at of rim)
      for (const step of sides) {
        const n = at + step,
          x = n % X,
          z = Math.floor(n / (X * Y));
        if (known[n] || x === 0 || x === X - 1 || z <= 0 || z >= Z - 1) continue;
        const y = Math.floor(n / X) % Y;
        if (y === Y - 1) continue;
        known[n] = 2;
        found.push(n);
      }
    for (const n of found) {
      let sum = 0;
      for (const step of sides) {
        const m = n + step;
        if (known[m] !== 1) continue;
        sum++;
        for (let k = 0; k < PER_BLOCK; k++) out[PER_BLOCK * n + k] += out[PER_BLOCK * m + k];
      }
      for (let k = 0; k < PER_BLOCK; k++) out[PER_BLOCK * n + k] /= sum;
    }
    for (const n of found) known[n] = 1;
    rim = found;
  }
  for (let at = 0; at < count; at++) if (!known[at]) out.set(open, PER_BLOCK * at);
}
