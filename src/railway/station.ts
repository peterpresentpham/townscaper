import * as THREE from 'three';
import { Kit, type Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { RAIL_TOP } from './line';
import { CAR, Y } from './style';
import { STATION_X, TRACK_Z } from './track';

/** The platform, seen from the middle of the train. Its near edge leaves a gap to the carriages. */
export const PLATFORM = {
  from: -8.6,
  to: 5.2,
  near: CAR.width / 2 + 0.14,
  far: CAR.width / 2 + 2.05,
  /** Height of its top above the rails. */
  top: Y.floor - 0.05,
};
/** Turns places on the platform into places in the world. */
export const onPlatform = (x: number, y: number, z: number): Vec3 => [STATION_X + x, RAIL_TOP + y, TRACK_Z + z];

const tone = {
  slab: '#d9cfba',
  edge: '#f1e8d2',
  stone: '#a99a86',
  dark: '#7d7266',
  wood: '#7a4a2e',
  pale: '#a8683c',
  iron: '#34465a',
  roof: '#c9563a',
  board: '#1d5560',
  cream: '#f4ead0',
  red: '#c23b2e',
};
/** Where the shelter stands: beside the first carriage, clear of the doors. */
const SHELTER = { x: -6.55, z: PLATFORM.near + 1.18, wide: 2.7, deep: 1.1, high: 2.05 };

/** A slab of stone on pillars in the sea, with steps that lead down into the water. */
function buildPlatform(k: Kit) {
  const { from, to, near, far, top } = PLATFORM,
    long = to - from,
    deep = far - near,
    [x, z] = [(from + to) / 2, (near + far) / 2];
  k.box(long, 0.14, deep, [x, top - 0.13, z], tone.slab, { surface: Surface.Paving });
  // A pale kerb all round, a little proud of the slab.
  for (const [w, d, a, b] of [
    [long + 0.1, 0.2, x, near + 0.08],
    [long + 0.1, 0.16, x, far],
    [0.16, deep, from, z],
    [0.16, deep, to, z],
  ])
    k.box(w, 0.2, d, [a, top - 0.1, b], tone.edge, { jitter: 0.02 });
  k.box(long - 0.3, 0.16, deep - 0.3, [x, top - 0.27, z], tone.dark);
  for (let n = 0; n < 7; n++) {
    const px = from + 0.6 + (n * (long - 1.2)) / 6;
    for (const pz of [near + 0.32, far - 0.32]) {
      k.box(0.42, 1.3, 0.42, [px, top - 0.95, pz], tone.stone, { surface: Surface.Stone });
      k.box(0.54, 0.12, 0.54, [px, top - 0.38, pz], tone.edge, { jitter: 0.02 });
    }
  }
  for (let n = 0; n < 4; n++)
    k.box(0.34, 0.6, deep - 0.5, [to + 0.24 + n * 0.32, top - 0.46 - n * 0.19, z], tone.slab, {
      surface: Surface.Stone,
    });
}

/** Four posts, a tiled roof and a bench to wait on. */
function buildShelter(k: Kit) {
  const { x, z, wide, deep, high } = SHELTER;
  k.at([x, PLATFORM.top, z], 0, () => {
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const [px, pz] = [(a * wide) / 2, (b * deep) / 2];
        k.box(0.1, high, 0.1, [px, high / 2, pz], tone.wood);
        k.box(0.18, 0.12, 0.18, [px, 0.06, pz], tone.stone);
        k.rod([px, high - 0.42, pz], [px - a * 0.36, high - 0.06, pz], 0.03, tone.wood);
      }
    for (const b of [-1, 1]) k.box(wide + 0.3, 0.12, 0.1, [0, high, (b * deep) / 2], tone.wood);
    for (const a of [-1, 0, 1]) k.box(0.1, 0.1, deep + 0.36, [(a * wide) / 2, high + 0.07, 0], tone.wood);
    // Two slopes that meet at a ridge, boarded underneath.
    const rise = 0.42,
      half = deep / 2 + 0.34,
      slope = Math.atan2(rise, half),
      down = Math.hypot(rise, half);
    for (const b of [-1, 1]) {
      const p: Vec3 = [0, high + 0.12 + rise / 2, (b * half) / 2];
      k.box(wide + 0.7, 0.05, down, [p[0], p[1], p[2]], tone.pale, { r: [b * slope, 0, 0] });
      k.add(new THREE.PlaneGeometry(wide + 0.8, down + 0.06), tone.roof, {
        surface: Surface.Tile,
        p: [p[0], p[1] + 0.05, p[2]],
        r: [b > 0 ? slope - Math.PI / 2 : Math.PI / 2 - slope, 0, b > 0 ? 0 : Math.PI],
      });
      k.box(wide + 0.84, 0.09, 0.05, [0, high + 0.12, b * (half + 0.02)], tone.cream, { jitter: 0.02 });
      for (const a of [-1, 1])
        k.box(0.06, 0.1, down + 0.06, [a * (wide / 2 + 0.4), p[1] + 0.03, p[2]], tone.cream, {
          r: [b * slope, 0, 0],
          jitter: 0.02,
        });
    }
    k.rod([-wide / 2 - 0.42, high + 0.2 + rise, 0], [wide / 2 + 0.42, high + 0.2 + rise, 0], 0.06, tone.roof);
    // The bench, and a lifebelt on one of the posts.
    for (let n = 0; n < 3; n++) k.box(1.7, 0.035, 0.11, [0, 0.42, 0.14 + n * 0.13], tone.pale);
    for (let n = 0; n < 2; n++) k.box(1.7, 0.1, 0.03, [0, 0.62 + n * 0.15, 0.5], tone.pale);
    for (const a of [-0.7, 0.7]) {
      k.box(0.06, 0.42, 0.36, [a, 0.21, 0.27], tone.iron);
      k.box(0.05, 0.46, 0.04, [a, 0.62, 0.52], tone.iron);
    }
    for (let n = 0; n < 8; n++)
      k.add(new THREE.TorusGeometry(0.19, 0.05, 8, 5, Math.PI / 4), n % 2 ? tone.red : tone.cream, {
        p: [wide / 2, 1.2, deep / 2 + 0.09],
        r: [0, 0, (n * Math.PI) / 4],
        jitter: 0,
      });
    // A lamp under the ridge.
    k.rod([0, high + 0.4, 0], [0, high - 0.12, 0], 0.012, tone.iron);
    k.add(new THREE.SphereGeometry(0.085, 14, 10), '#ffdca4', {
      surface: Surface.Lamp,
      jitter: 0,
      p: [0, high - 0.2, 0],
    });
  });
}

/** The name board. The stop is called after a cloud, and shows one instead of a word. */
function buildBoard(k: Kit) {
  k.at([4.1, PLATFORM.top, PLATFORM.far - 0.22], 0, () => {
    for (const a of [-0.62, 0.62]) {
      k.box(0.075, 1.62, 0.075, [a, 0.81, 0], tone.wood);
      k.add(new THREE.SphereGeometry(0.055, 10, 8), tone.cream, { p: [a, 1.66, 0] });
    }
    k.box(1.36, 0.58, 0.05, [0, 1.25, 0], tone.cream, { jitter: 0 });
    k.box(1.26, 0.48, 0.07, [0, 1.25, 0], tone.board, { jitter: 0 });
    for (const side of [-1, 1]) {
      const disc = (r: number, x: number, y: number) =>
        k.add(new THREE.CylinderGeometry(r, r, 0.012, 24), tone.cream, {
          p: [x, 1.25 + y, side * 0.036],
          r: [Math.PI / 2, 0, 0],
          jitter: 0,
        });
      disc(0.075, -0.13, -0.035);
      disc(0.11, -0.01, 0.015);
      disc(0.08, 0.13, -0.03);
      k.box(0.27, 0.075, 0.012, [0, 1.178, side * 0.036], tone.cream, { jitter: 0 });
      for (const a of [-1, 1]) k.box(0.2, 0.022, 0.012, [a * 0.42, 1.25, side * 0.036], tone.cream, { jitter: 0 });
    }
  });
}

/** An iron lantern on a post. */
function buildLantern(k: Kit, x: number) {
  k.at([x, PLATFORM.top, PLATFORM.far - 0.2], 0, () => {
    const lathe = (profile: [number, number][], shade: string, surface = Surface.Gloss, sides = 14) =>
      k.add(
        new THREE.LatheGeometry(
          profile.map(([r, y]) => new THREE.Vector2(r, y)),
          sides,
        ),
        shade,
        { surface, jitter: 0 },
      );
    lathe(
      [
        [0.12, 0],
        [0.12, 0.06],
        [0.07, 0.12],
        [0.045, 0.3],
        [0.032, 0.34],
        [0.028, 1.9],
        [0.05, 1.93],
        [0.05, 1.97],
        [0.1, 2.02],
        [0.1, 2.05],
      ],
      tone.iron,
    );
    lathe(
      [
        [0.085, 2.05],
        [0.125, 2.3],
      ],
      '#ffdca4',
      Surface.Lamp,
      6,
    );
    lathe(
      [
        [0.16, 2.29],
        [0.15, 2.32],
        [0.06, 2.42],
        [0.025, 2.45],
        [0.025, 2.49],
        [0.001, 2.52],
      ],
      tone.iron,
      Surface.Gloss,
      6,
    );
  });
}

/** The small stop in the sea, where the train waits. It comes and goes with the poles beside it. */
export function buildStation() {
  const k = new Kit(371);
  k.at(onPlatform(0, 0, 0), 0, () => {
    buildPlatform(k);
    buildShelter(k);
    buildBoard(k);
    for (const x of [-4.6, 2.9]) buildLantern(k, x);
    // Somebody's trunk, left behind.
    k.box(0.62, 0.34, 0.36, [-4.98, PLATFORM.top + 0.17, PLATFORM.far - 0.62], tone.pale);
    for (const a of [-0.18, 0.18])
      k.box(0.045, 0.36, 0.38, [-4.98 + a, PLATFORM.top + 0.175, PLATFORM.far - 0.62], tone.wood);
  });
  return k;
}
