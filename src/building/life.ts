// Signs that people live here: washing, climbing plants, street lamps, shop signs and mooring poles.
import * as THREE from 'three';
import { S, hash } from '../core/grid';
import type { Town } from '../core/town';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import type { FaceLayout } from './facadeLayout';
import { C } from './pieces';

const H = S / 2,
  Q = Math.PI / 2;
const CLOTHES = ['#fffaf0', '#e8736b', '#6fa8cf', '#f5c65d', '#fffaf0', '#7bb79a', '#d58bb0'];
const LEAVES = ['#3f8b4b', '#5da548', '#2f7a50', '#79b84e'];
export const BLOSSOM = ['#ee5f97', '#fff3dc', '#b77be0', '#f58a3c'];

/** Flat shapes seen from +z: an ivy leaf hanging down, and an open flower with five petals. */
function fan(points: number[][], middle: Vec3) {
  const at = points.flatMap((p, n) => [...middle, ...p, ...points[(n + 1) % points.length]]);
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}
const IVY = fan(
  [
    [0, 0.5, 0],
    [-0.5, 0.42, -0.1],
    [-0.36, 0, -0.08],
    [0, -0.75, 0],
    [0.36, 0, -0.08],
    [0.5, 0.42, -0.1],
  ],
  [0, 0.12, 0.1],
);
const FLOWER = fan(
  Array.from({ length: 15 }, (_, n) => {
    const a = (n * 2 * Math.PI) / 15,
      r = n % 3 ? 0.62 : 0.3;
    return [r * Math.cos(a), r * Math.sin(a), n % 3 ? 0.16 : 0.05];
  }),
  [0, 0, 0],
);
/** One leaf of a climbing plant, or a flower when `bloom` is given. */
export function climber(k: Kit, p: Vec3, r: Vec3, bloom: string | undefined, n: number) {
  const size = (bloom ? 0.1 : 0.105) * (0.8 + 0.5 * hash(n, 77));
  k.add(bloom ? FLOWER : IVY, bloom ?? LEAVES[n % LEAVES.length], {
    p: bloom ? [p[0], p[1], p[2] + 0.03] : p,
    r,
    s: [size, size, size],
    jitter: 0.12,
  });
}
const TRADES = ['#c94f45', '#2d6f8e', '#3b8465', '#d29236'];

/** A line of washing between two facing houses, over a street or a canal. */
export function laundry(k: Kit, town: Town, i: number, y: number) {
  if (town.cells[i].rooms.length || hash(i, 64) > 0.45) return;
  const d = [0, 1].find((d) => town.hasAt(i, d, 1) && town.hasAt(i, d + 2, 1));
  if (d === undefined) return;
  k.at([0, y, 0], d * Q, () => {
    const x = 0.4 * (hash(i, 67) - 0.5),
      steps = 10;
    const at = (n: number): Vec3 => {
      const u = (2 * n) / steps - 1;
      return [x, 1.78 - 0.2 * (1 - u * u), u * H];
    };
    for (let n = 0; n < steps; n++) k.rod(at(n), at(n + 1), 0.011, '#d9d2c0');
    for (let n = 1; n < steps; n++) {
      if (hash(i, n, 68) < 0.2) continue;
      const [, top, z] = at(n);
      const w = 0.19 + 0.08 * hash(i, n, 69),
        h = 0.3 + 0.24 * hash(i, n, 70);
      k.add(new THREE.PlaneGeometry(w, h, 1, 2), CLOTHES[Math.floor(hash(i, n, 71) * CLOTHES.length)], {
        p: [x, top - h / 2, z],
        r: [0, Q, 0],
        surface: Surface.Cloth,
      });
    }
  });
}

/** Leaves up one edge of a wall, from the street to the first or second floor. */
export function vine(k: Kit, town: Town, i: number, face: FaceLayout, f: number, height: number) {
  const { d } = face;
  if (hash(i, d, 65) > 0.2 || f > 1 + +(hash(i, d, 72) < 0.5) || face.entrance) return;
  // It has to be rooted in the ground.
  for (let below = 0; below < f; below++) if (!town.has(i, below) || town.hasAt(i, d, below)) return;
  if (town.cells[i].t === 'water') return;
  const right = hash(i, d, 73) < 0.5,
    last = !town.has(i, f + 1) || f > +(hash(i, d, 72) < 0.5);
  const edge = right ? face.to : face.from,
    inward = right ? -1 : 1;
  // Stay clear of the nearest window and its shutters.
  const room = Math.min(...face.openings.map((o) => Math.abs(edge - o.x) - (o.shutters ? 0.6 : 0.44)));
  if (room < 0.12) return;
  const bloom = BLOSSOM[Math.floor(hash(i, d, 74) * BLOSSOM.length)];
  const count = 120;
  for (let n = 0; n < count; n++) {
    const u = hash(i, d, f, n, 1),
      v = (n + hash(i, d, f, n, 2)) / count;
    // Thins out towards the top of the last floor.
    const width = Math.min(0.34, room) * (last ? 1 - 0.75 * v : 1);
    climber(
      k,
      [edge + inward * (0.03 + u * width), v * height * (last ? 0.88 : 1), 0.03 + 0.05 * hash(i, d, f, n, 3)],
      [0.55 * (hash(i, d, f, n, 6) - 0.2), 0.8 * (u - 0.5), 1.6 * (hash(i, d, f, n, 5) - 0.5)],
      hash(i, d, f, n, 4) < 0.24 ? bloom : undefined,
      n,
    );
  }
}

/** A painted board beside the door, hung from an iron arm. */
export function shopSign(k: Kit, i: number, face: FaceLayout) {
  const door = face.openings.find((o) => o.door);
  if (!door || hash(i, 66) > 0.34) return;
  const x = door.x - 0.72;
  if (x < face.from + 0.1) return;
  const paint = TRADES[Math.floor(hash(i, 75) * TRADES.length)];
  k.rod([x, 2.12, 0], [x, 2.12, 0.62], 0.02, C.iron);
  k.rod([x, 1.9, 0.02], [x, 2.11, 0.3], 0.014, C.iron);
  for (const z of [0.22, 0.5]) k.rod([x, 2.12, z], [x, 2.01, z], 0.01, C.iron);
  k.box(0.045, 0.36, 0.44, [x, 1.83, 0.36], paint, { surface: Surface.Gloss });
  k.box(0.052, 0.28, 0.36, [x, 1.83, 0.36], C.cream);
  k.add(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 14), paint, { p: [x, 1.83, 0.36], r: [0, 0, Q] });
}

/** Drawn with the origin in the middle of a quay edge and +z towards the water. */
export function quayside(k: Kit, town: Town, i: number, d: number) {
  const water = town.at(i, d);
  // On the railing, between two posts.
  if (hash(i, d, 62) < 0.4) k.perch([0.36, 0.496, 0.13]);
  // Behind the railing, clear of the lamp and the bench.
  if (hash(i, d, 81) < 0.5) k.nook([-0.85, 0, -0.22], 'sit', [1.25, 0, -0.22]);
  if (!town.has(i, 0) && hash(i, d, 61) < 0.36) streetLamp(k, -1.25, -0.3);
  if (water?.t === 'water' && !water.rooms.length && hash(i, d, 63) < 0.17)
    for (const [x, z, high] of [
      [0.72, 0.52, 0.75],
      [1.02, 0.7, 0.5],
    ])
      mooringPole(k, x, z, high, hash(i, d, 76) < 0.5 ? '#c9453f' : '#2f64a0');
}

function streetLamp(k: Kit, x: number, z: number) {
  k.add(new THREE.CylinderGeometry(0.1, 0.14, 0.2, 8), C.iron, { p: [x, 0.1, z] });
  k.rod([x, 0.15, z], [x, 1.86, z], 0.04, C.iron);
  k.add(new THREE.CylinderGeometry(0.14, 0.09, 0.06, 6), C.iron, { p: [x, 1.88, z] });
  k.add(new THREE.CylinderGeometry(0.135, 0.09, 0.27, 6), '#ffe5aa', { p: [x, 2.05, z], glow: true });
  k.add(new THREE.ConeGeometry(0.2, 0.17, 6), C.iron, { p: [x, 2.27, z] });
  k.add(new THREE.SphereGeometry(0.035, 6, 5), C.iron, { p: [x, 2.38, z] });
  k.stands([x, 0, z], 0.2);
  k.lamp([x, 1.95, z + 0.25]);
  k.perch([x, 2.412, z]);
}

function mooringPole(k: Kit, x: number, z: number, high: number, paint: string) {
  const foot = -2.1,
    bands = 9;
  const step = (high - foot) / bands;
  for (let n = 0; n < bands; n++)
    k.add(new THREE.CylinderGeometry(0.066, 0.066, step, 8), n % 2 ? C.cream : paint, {
      p: [x, foot + (n + 0.5) * step, z],
    });
  k.add(new THREE.SphereGeometry(0.095, 10, 8), '#ffc04a', { p: [x, high + 0.06, z] });
  k.perch([x, high + 0.152, z]);
}
