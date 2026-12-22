import { MAP_SIZE } from './config.ts';

/** Width of a cell in world units. */
export const S = 3.2;
export type Pt = [number, number];

/** What a cell knows about its place. Sides count from +z towards +x: 0 = +z, 1 = +x, 2 = -z, 3 = -x. */
export interface Place {
  /** The cell across each side, or -1 past the edge of the map. */
  neighbors: number[];
  /** From straight coordinates inside the cell, -S/2 to S/2, to the bent world. */
  warp: (x: number, z: number) => Pt;
  /** The four corners, back left first, then clockwise seen from below. */
  vertices: Pt[];
  /** Every cell that shares each corner. */
  corners: number[][];
}

export const CELLS = MAP_SIZE * MAP_SIZE;
const HALF = MAP_SIZE / 2;
export const cellX = (i: number) => (i % MAP_SIZE) - HALF,
  cellZ = (i: number) => Math.floor(i / MAP_SIZE) - HALF;
/** The cell at a column and row counted from the middle of the map, or -1 outside it. */
export const cellAt = (x: number, z: number) =>
  x < -HALF || z < -HALF || x >= HALF || z >= HALF ? -1 : (z + HALF) * MAP_SIZE + x + HALF;

export function hash(...n: number[]): number {
  // Fixed chance per cell, so details never jump about.
  let h = 2166136261;
  for (const v of n) h = Math.imul(h ^ (v + 101), 16777619) ^ (h >>> 13);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Corners of the gently curved grid. */
function wave(x: number, z: number): Pt {
  return [
    x + 1.7 * Math.sin(z * 0.17 + 0.6) + 0.35 * Math.sin(x * 0.5 + z * 0.9),
    z + 1.5 * Math.sin(x * 0.15 - 0.4) + 0.35 * Math.sin(z * 0.6 - x * 0.8),
  ];
}

/** Clear cells between two turned pairs. Fewer would squeeze the cells between them. */
const PAIR_GAP = 3;
interface Pair {
  x: number;
  z: number;
  vertical: 0 | 1;
  reverse: boolean;
}
/** Pairs of cells whose shared wall gets turned. They bend the streets around them. */
function pickPairs(): Pair[] {
  const wishes: (Pair & { rank: number })[] = [];
  for (let z = 0; z < MAP_SIZE; z++)
    for (let x = 0; x < MAP_SIZE; x++)
      for (const vertical of [0, 1] as const) {
        if (x + 1 - vertical >= MAP_SIZE || z + vertical >= MAP_SIZE) continue;
        // Counted from the middle, so another map size keeps most of the town in shape.
        const at = [x - HALF, z - HALF, vertical];
        wishes.push({ x, z, vertical, reverse: hash(...at, 7) < 0.5, rank: hash(...at, 3) });
      }
  wishes.sort((a, b) => a.rank - b.rank);
  const taken = new Uint8Array(CELLS);
  return wishes.filter(({ x, z, vertical }) => {
    const x1 = x + 1 - vertical,
      z1 = z + vertical;
    if (taken[z * MAP_SIZE + x] || taken[z1 * MAP_SIZE + x1]) return false;
    for (let v = Math.max(0, z - PAIR_GAP + 1); v < Math.min(MAP_SIZE, z1 + PAIR_GAP); v++)
      for (let u = Math.max(0, x - PAIR_GAP + 1); u < Math.min(MAP_SIZE, x1 + PAIR_GAP); u++)
        taken[v * MAP_SIZE + u] = 1;
    return true;
  });
}

const RELAX_STEPS = 160; // enough for the corners to stop moving
/**
 * Pull every cell towards the square that fits it best. Streets still bend around the turned
 * pairs, while walls stay close to perpendicular.
 */
function squareUp(points: Pt[], quads: number[][]): Pt[] {
  const at = Float64Array.from(points.flat()),
    sum = new Float64Array(at.length),
    count = new Uint8Array(points.length);
  for (const v of quads.flat()) count[v]++;
  for (let step = 0; step < RELAX_STEPS; step++) {
    sum.fill(0);
    for (const [a, b, c, d] of quads) {
      const ax = at[2 * a],
        az = at[2 * a + 1],
        bx = at[2 * b],
        bz = at[2 * b + 1],
        cx = at[2 * c],
        cz = at[2 * c + 1],
        dx = at[2 * d],
        dz = at[2 * d + 1];
      const mx = (ax + bx + cx + dx) / 4,
        mz = (az + bz + cz + dz) / 4;
      // Turn the four arms onto the first one. Their mean is the arm of the square.
      let x = ax + bz - cx - dz,
        z = az - bx - cz + dx;
      const scale = Math.SQRT1_2 / Math.hypot(x, z);
      x *= scale;
      z *= scale;
      sum[2 * a] += mx + x;
      sum[2 * a + 1] += mz + z;
      sum[2 * b] += mx - z;
      sum[2 * b + 1] += mz + x;
      sum[2 * c] += mx - x;
      sum[2 * c + 1] += mz - z;
      sum[2 * d] += mx + z;
      sum[2 * d + 1] += mz - x;
    }
    for (let v = 0; v < at.length; v++) at[v] = (at[v] + sum[v] / count[v >> 1]) / 2;
  }
  return points.map((_, v) => [at[2 * v] * S, at[2 * v + 1] * S]);
}

export function makeGrid(irregular: boolean): Place[] {
  const row = MAP_SIZE + 1;
  const quads = Array.from({ length: CELLS }, (_, i) => {
    const a = i + Math.floor(i / MAP_SIZE);
    return [a, a + 1, a + row + 1, a + row];
  });
  const points = Array.from({ length: row * row }, (_, i): Pt => [(i % row) - HALF, Math.floor(i / row) - HALF]);
  if (irregular)
    for (const { x, z, vertical, reverse } of pickPairs()) {
      const i = x + z * MAP_SIZE,
        j = i + (vertical ? MAP_SIZE : 1);
      const shift = (q: number[], n: number) => q.slice(n).concat(q.slice(0, n));
      const [a, b, , f] = shift(quads[i], vertical);
      const [, c, d, e] = shift(quads[j], vertical);
      // Around both cells run a b c d e f. Replace the wall b-e with a-d or c-f.
      quads[i] = shift(reverse ? [a, b, c, f] : [a, d, e, f], (4 - vertical) % 4);
      quads[j] = shift(reverse ? [f, c, d, e] : [a, b, c, d], (4 - vertical) % 4);
    }
  const owners = points.map(() => [] as number[]);
  const edges = new Map<number, number>();
  quads.forEach((q, i) =>
    q.forEach((v, k) => {
      owners[v].push(i);
      edges.set(v * points.length + q[(k + 1) % 4], i);
    }),
  );
  const vertices = irregular ? squareUp(points, quads) : points.map(([x, z]) => wave(x * S, z * S));
  return quads.map((q) => {
    const [a, b, d, c] = q.map((v) => vertices[v]);
    return {
      neighbors: [2, 1, 0, 3].map((k) => edges.get(q[(k + 1) % 4] * points.length + q[k]) ?? -1),
      warp: (x, z) => {
        const u = x / S + 0.5,
          v = z / S + 0.5;
        const f = (k: 0 | 1) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
        return [f(0), f(1)];
      },
      vertices: q.map((v) => vertices[v]),
      corners: q.map((v) => owners[v]),
    };
  });
}
