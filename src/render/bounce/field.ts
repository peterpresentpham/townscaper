import { BLOCK, SPLAT, type Splat } from './voxels.ts';

/** What a ray meets: a side of a block, the open sky, or the sea beyond the grid. */
export const SKY = -1,
  SEA = -2;
/** The layer of blocks that stands for the sea. The next one holds the waterline. */
const SEA_LAYER = -3;
/** Open blocks kept around the town, so that light at the rim of the grid is that of the open sea. */
const MARGIN = 4;
/**
 * A block with this much surface in it, as a share of one of its sides, stops light. With less, down to `THIN`,
 * it does so only as part of the shell of a house: railings and sills in the open let light through.
 */
const DENSE = 0.6,
  THIN = 0.12;
/** Light is worked out this many blocks away from any surface. Further out it is spread. */
const REACH = 2;
const RAYS = 56;

/** Directions spread evenly over a sphere. */
export const DIRECTIONS = Array.from({ length: RAYS }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / RAYS,
    r = Math.sqrt(1 - y * y),
    turn = i * 2.39996323;
  return [r * Math.cos(turn), y, r * Math.sin(turn)] as const;
});

/** Everything about the town that does not change with the time of day. */
export interface Field {
  /** Blocks along x, y and z, and the lowest corner of the grid. */
  size: [number, number, number];
  min: [number, number, number];
  /** 0: open, 1: a surface, 2: inside a house, 3: sea. */
  kind: Uint8Array;
  /** Paint of each surface. */
  paint: Float32Array;
  surfaces: Uint32Array;
  /** Open blocks near a surface, and what each of their rays meets: 6 × block + side, `SKY` or `SEA`. */
  air: Uint32Array;
  hits: Int32Array;
}
/** Steps to the six neighbours, in the order of the sides: -x, +x, -y, +y, -z, +z. */
export const sidesOf = ([X, Y]: Field['size']) => [-1, 1, -X, X, -X * Y, X * Y];

/** Follows a ray from the middle of an open block. */
export function march({ size: [X, Y, Z], kind }: Pick<Field, 'size' | 'kind'>, from: number, d: readonly number[]) {
  let x = from % X,
    y = Math.floor(from / X) % Y,
    z = Math.floor(from / (X * Y));
  const sx = d[0] > 0 ? 1 : -1,
    sy = d[1] > 0 ? 1 : -1,
    sz = d[2] > 0 ? 1 : -1,
    [tx, ty, tz] = [Math.abs(1 / d[0]), Math.abs(1 / d[1]), Math.abs(1 / d[2])];
  let ax = tx / 2,
    ay = ty / 2,
    az = tz / 2;
  for (;;) {
    let side: number;
    if (ax < ay && ax < az) {
      x += sx;
      ax += tx;
      side = sx > 0 ? 0 : 1;
    } else if (ay < az) {
      y += sy;
      ay += ty;
      side = sy > 0 ? 2 : 3;
    } else {
      z += sz;
      az += tz;
      side = sz > 0 ? 4 : 5;
    }
    if (x < 0 || z < 0 || x >= X || z >= Z || y < 0 || y >= Y) return d[1] < 0 ? SEA : SKY;
    const at = x + X * (y + Y * z);
    if (kind[at]) return 6 * at + side;
  }
}

/**
 * Puts the town together from its splats and sends out the rays. Null when nothing is built.
 * `before` is the town a moment ago: rays that stay clear of what has changed since are taken from there.
 */
export function createField(splats: Iterable<Splat>, before?: Field | null): Field | null {
  const all = [...splats],
    low = [Infinity, SEA_LAYER, Infinity],
    high = [-Infinity, SEA_LAYER, -Infinity];
  for (const s of all)
    for (let i = 0; i < s.length; i += SPLAT)
      for (let k = 0; k < 3; k++) {
        if (k !== 1) low[k] = Math.min(low[k], s[i + k] - MARGIN);
        high[k] = Math.max(high[k], s[i + k] + MARGIN);
      }
  if (low[0] === Infinity) return null;
  const size: Field['size'] = [high[0] - low[0] + 1, high[1] - low[1] + 1, high[2] - low[2] + 1],
    [X, Y, Z] = size,
    count = X * Y * Z,
    area = new Float32Array(count),
    paint = new Float32Array(3 * count);
  for (const s of all)
    for (let i = 0; i < s.length; i += SPLAT) {
      const y = s[i + 1] - low[1];
      if (y < 1) continue;
      const at = s[i] - low[0] + X * (y + Y * (s[i + 2] - low[2]));
      area[at] += s[i + 3];
      for (let k = 0; k < 3; k++) paint[3 * at + k] += s[i + 4 + k];
    }
  // Light only comes from outside: whatever the open air cannot reach is the inside of a house.
  const kind = new Uint8Array(count).fill(2),
    steps = sidesOf(size),
    surfaces: number[] = [];
  for (let at = 0; at < count; at++) {
    if (Math.floor(at / X) % Y === 0) kind[at] = 3;
    else if (area[at] > THIN * BLOCK * BLOCK) kind[at] = 1;
  }
  const start = X * (Y - 1),
    queue = [start];
  kind[start] = 0;
  while (queue.length) {
    const at = queue.pop()!,
      x = at % X,
      y = Math.floor(at / X) % Y,
      z = Math.floor(at / (X * Y)),
      inside = [x > 0, x < X - 1, y > 0, y < Y - 1, z > 0, z < Z - 1];
    for (let s = 0; s < 6; s++)
      if (inside[s] && kind[at + steps[s]] === 2) {
        kind[at + steps[s]] = 0;
        queue.push(at + steps[s]);
      }
  }
  for (let at = 0; at < count; at++) {
    if (kind[at] !== 1) continue;
    if (area[at] > DENSE * BLOCK * BLOCK || steps.some((step) => kind[at + step] === 2)) {
      surfaces.push(at);
      for (let k = 0; k < 3; k++) paint[3 * at + k] /= area[at];
    } else kind[at] = 0;
  }
  // The margin keeps every surface further than `REACH` from the rim, but for the sea below.
  const near = new Uint8Array(count),
    air: number[] = [];
  for (const at of surfaces) {
    const y = Math.floor(at / X) % Y;
    for (let c = -REACH; c <= REACH; c++)
      for (let b = Math.max(1 - y, -REACH); b <= REACH; b++)
        for (let a = -REACH; a <= REACH; a++) {
          const n = at + a + X * (b + Y * c);
          if (near[n] || kind[n]) continue;
          near[n] = 1;
          air.push(n);
        }
  }
  const field: Field = {
    size,
    min: [low[0] * BLOCK, low[1] * BLOCK, low[2] * BLOCK],
    kind,
    paint,
    surfaces: new Uint32Array(surfaces),
    air: new Uint32Array(air),
    hits: new Int32Array(air.length * RAYS),
  };
  const kept = before && size.every((n, k) => n === before.size[k] && field.min[k] === before.min[k]);
  send(field, kept ? before : null);
  return field;
}

/** Finds out what each ray meets. */
function send(field: Field, before: Field | null) {
  const { size, kind, air, hits } = field,
    [X, Y] = size,
    slots = new Int32Array(kind.length).fill(-1),
    low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity],
    placeOf = (at: number) => [at % X, Math.floor(at / X) % Y, Math.floor(at / (X * Y))];
  if (before) {
    before.air.forEach((at, i) => (slots[at] = i));
    for (let at = 0; at < kind.length; at++)
      if (kind[at] !== before.kind[at])
        placeOf(at).forEach((n, k) => {
          low[k] = Math.min(low[k], n - 0.5);
          high[k] = Math.max(high[k], n + 0.5);
        });
  }
  /** Whether a ray comes through the box around all changes. */
  const crosses = (from: number[], d: readonly number[]) => {
    let enter = 0,
      leave = Infinity;
    for (let k = 0; k < 3; k++) {
      const a = (low[k] - from[k]) / d[k],
        b = (high[k] - from[k]) / d[k];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    return enter <= leave;
  };
  for (let i = 0, n = 0; i < air.length; i++) {
    const at = air[i],
      slot = slots[at],
      from = placeOf(at);
    for (let r = 0; r < RAYS; r++, n++)
      hits[n] =
        before && slot >= 0 && !crosses(from, DIRECTIONS[r])
          ? before.hits[slot * RAYS + r]
          : march(field, at, DIRECTIONS[r]);
  }
}
