import * as THREE from 'three';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { C } from './pieces';
import { polygons, wallFrame } from './walls';
import { S, hash } from '../core/grid';
import type { Town } from '../core/town';

const H = S / 2,
  Q = Math.PI / 2;
const RIDGE = 1.35,
  WALL_TOP = 0.08,
  EAVE = 0.24, // overhang past the walls, in cell units so that neighbours meet
  VERGE = 0.15, // overhang past a gable
  PITCH = (RIDGE - WALL_TOP) / H,
  DROP = WALL_TOP - EAVE * PITCH, // height of the eave line
  SOFFIT = 0.5, // how far the eave lining reaches back over a bevelled corner
  COURSES: Vec3 = [DROP, RIDGE, 7];
/** Share of roofs with a chimney. */
const CHIMNEYS = 0.18;
/** Fired clay from one kiln or another. Every wall colour has the one that suits it. */
const CLAY = [
  '#b8503f',
  '#d2734b',
  '#b35a43',
  '#c8674a',
  '#c97050',
  '#a94b3c',
  '#cf7f55',
  '#9c4a40',
  '#bd5a47',
  '#c06a4c',
];
/** Width of one round tile, as in the roof pattern, and how far its lip sticks out and up. */
const TILE = 0.4,
  LIP = 0.07,
  CREST = 0.085;

/** The ends of the lowest row of tiles: a wavy edge along the eave. */
function eaveTiles(k: Kit, left: number, right: number, y: number, out: number, color: string) {
  const vertices: Vec3[] = [];
  const back = 0.3,
    steps = 5;
  for (let n = Math.ceil((-H - left) / TILE - 0.2); (n + 0.8) * TILE <= H + right; n++) {
    const rim = (s: number, z: number, high: number): Vec3 => {
      const a = (Math.PI * s) / steps;
      return [(n + 0.5 - 0.47 * Math.cos(a)) * TILE, y - (z - out) * PITCH + high * Math.sin(a) + 0.004, z];
    };
    const front = out + LIP;
    for (let s = 0; s < steps; s++) {
      const a = rim(s, front, CREST),
        b = rim(s + 1, front, CREST),
        c = rim(s + 1, out - back, 0.012),
        d = rim(s, out - back, 0.012);
      vertices.push(a, b, c, a, c, d);
      // The dark hollow under the tile.
      if (s)
        vertices.push(rim(0, front - 0.012, CREST), rim(s + 1, front - 0.012, CREST), rim(s, front - 0.012, CREST));
    }
  }
  const perTile = 6 * steps + 3 * (steps - 1);
  let at = 0;
  polygons(k, vertices, color, Surface.Plain, (c) => {
    const inTile = at++ % perTile,
      hollow = inTile >= 6 && (inTile - 6) % 9 >= 6;
    c.multiplyScalar(hollow ? 0.3 : 0.86 + 0.24 * hash(Math.floor((at - 1) / perTile), Math.round(out * 100), 5));
  });
}

// The gable reaches out to both eave tips and closes the end of each boxed eave.
function gableWall(k: Kit, town: Town, i: number, d: number, left: number, right: number, color: string) {
  const { length, place } = wallFrame(town.warpOf(i), d);
  const scale = length / S;
  // Stay just under the tiles, which bend slightly between their own corners.
  const top = RIDGE - 0.035;
  const tip = (over: number) => top - (H + over) * PITCH;
  const base = (over: number) => (over ? DROP - 0.1 : 0);
  k.on(place, k.height, () => {
    const l = -(H + left) * scale,
      r = (H + right) * scale;
    const a: Vec3 = [l, base(left), 0],
      b: Vec3 = [r, base(right), 0],
      c: Vec3 = [r, tip(right), 0],
      e: Vec3 = [l, tip(left), 0],
      peak: Vec3 = [0, top, 0];
    polygons(k, [a, b, peak, b, c, peak, a, peak, e], color, Surface.Lime);
    k.add(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 12), C.cream, { p: [0, 0.48, 0.035], r: [Q, 0, 0] });
    k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), C.iron, { p: [0, 0.48, 0.05], r: [Q, 0, 0] });
  });
}

// A common ridge height and identical edge profiles let bends and T junctions meet exactly.
export function districtRoof(k: Kit, town: Town, i: number, f: number, color: string) {
  const links = [0, 1, 2, 3].filter((d) => town.hasAt(i, d, f) && !town.hasAt(i, d, f + 1));
  const end = links.length === 1 ? (links[0] + 2) % 4 : -1;
  const axis = hash(i, 23) < 0.5 ? 0 : 1;
  const high = RIDGE;
  const tile = CLAY[Math.max(0, C.walls.indexOf(color))];
  const gables = [0, 1, 2, 3].map((d) => (end === d || (!links.length && d % 2 === axis)) && !town.hasAt(i, d, f + 1));
  const over = [0, 1, 2, 3].map((d) => (town.hasAt(i, d, f) ? 0 : gables[d] ? VERGE : EAVE));
  for (let d = 0; d < 4; d++)
    k.at([0, 0, 0], d * Q, () => {
      const out = H + over[d],
        left = over[(d + 3) % 4],
        right = over[(d + 1) % 4];
      const gable = gables[d];
      if (links.includes(d) || gable) {
        // Slopes here face the two side walls, so their eaves set the corner heights.
        const a: Vec3 = [-H - left, WALL_TOP - left * PITCH, out],
          b: Vec3 = [H + right, WALL_TOP - right * PITCH, out],
          peak: Vec3 = [0, high, 0],
          mid: Vec3 = [0, high, out];
        polygons(k, [a, mid, peak, mid, b, peak], tile, Surface.Tile, undefined, COURSES);
        for (let n = 0; n < 5; n++) {
          k.rod([0, high, (n * out) / 5], [0, high, ((n + 1) * out) / 5], 0.066, '#dd8350');
          k.rod([0, high, (n * out) / 5], [0, high, (n * out) / 5 + 0.028], 0.074, '#a7563a');
        }
        if (gable) {
          gableWall(k, town, i, d, left, right, color);
          for (const v of [a, b]) k.rod(v, mid, 0.079, C.cream);
        }
      } else {
        // Beside a gable the slope runs on past the end wall at constant height.
        const y = WALL_TOP - over[d] * PITCH;
        const a: Vec3 = [-H - left, y, out],
          b: Vec3 = [H + right, y, out],
          peak: Vec3 = [0, high, 0];
        polygons(k, [a, b, peak], tile, Surface.Tile, undefined, COURSES);
        // Sloped skylight follows the pitch of the exposed roof plane.
        if (!town.hasAt(i, d, f + 1) && hash(i, d, 53) < 0.34 && !(d === 2 && hash(i, 77) < CHIMNEYS)) {
          const pitch = Math.atan(PITCH);
          const dz = 1.01;
          k.at([-0.22, high - dz * Math.tan(pitch) + 0.047, dz], 0, () => {
            const r: Vec3 = [pitch, 0, 0];
            k.box(0.65, 0.11, 0.74, [0, 0, 0], C.cream, { r });
            k.box(0.53, 0.05, 0.61, [0, 0.065, 0.05], '#314d64', {
              r,
              tint(c, _, __, z) {
                if (z < 0) c.multiplyScalar(2.3);
              },
            });
            k.box(0.033, 0.045, 0.63, [0, 0.09, 0.07], C.cream, { r });
          });
        }
        if (!over[d]) return;
        const width = S + left + right,
          x = (right - left) / 2;
        k.box(width, 0.11, 0.1, [x, y - 0.03, out - 0.03], '#773e46');
        // The lining stops just inside a gable wall. Only the fascia runs on to the verge.
        eaveTiles(
          k,
          gables[(d + 3) % 4] ? VERGE - 0.08 : left - 0.06,
          gables[(d + 1) % 4] ? VERGE - 0.08 : right - 0.06,
          y,
          out,
          tile,
        );
        const l = gables[(d + 3) % 4] ? -0.03 : left - 0.03,
          r = gables[(d + 1) % 4] ? -0.03 : right - 0.03;
        const lining = S + l + r,
          middle = (r - l) / 2;
        k.beam(lining, 0.07, 0.09, [middle, y - 0.115, out - 0.07], C.cream, 0.014);
        k.box(lining, 0.03, EAVE + SOFFIT, [middle, y - 0.1, out - (EAVE + SOFFIT) / 2 - 0.04], '#d9c4a6');
      }
    });
  if (hash(i, 77) < CHIMNEYS) {
    if (hash(i, 78) < 0.55) k.chimney([0.56, 2.1, -0.43]);
    k.box(0.36, 1.3, 0.39, [0.56, 1.12, -0.43], color, { surface: Surface.Lime });
    k.box(0.46, 0.12, 0.48, [0.56, 1.79, -0.43], C.cream);
    for (const x of [0.465, 0.655]) {
      k.add(new THREE.CylinderGeometry(0.074, 0.09, 0.22, 8), '#a74a37', { p: [x, 1.94, -0.43] });
      k.add(new THREE.CylinderGeometry(0.088, 0.088, 0.05, 8), '#d98a58', { p: [x, 2.04, -0.43] });
      k.add(new THREE.CylinderGeometry(0.06, 0.06, 0.018, 8), C.iron, { p: [x, 2.062, -0.43] });
    }
  }
}

export function casement(k: Kit, lit: boolean, shutters: boolean) {
  // Recess the glass behind the jambs and split the two sashes.
  k.box(0.635, 0.8, 0.052, [0, 0.38, 0.022], '#694940');
  k.box(0.488, 0.64, 0.026, [0, 0.39, 0.059], '#264560', {
    surface: lit ? Surface.LitGlass : Surface.Glass,
  });
  for (const sign of [-1, 1]) {
    k.box(0.054, 0.742, 0.112, [sign * 0.265, 0.39, 0.089], C.cream);
    k.box(0.48, 0.055, 0.112, [0, 0.39 + sign * 0.343, 0.089], C.cream);
  }
  k.box(0.038, 0.64, 0.052, [0, 0.39, 0.099], C.cream);
  k.box(0.48, 0.04, 0.06, [0, 0.414, 0.103], C.cream);
  k.box(0.685, 0.062, 0.235, [0, 0.004, 0.091], C.cream);
  k.box(0.6, 0.037, 0.17, [0, -0.045, 0.066], '#d5bba1');
  if (shutters)
    for (const sign of [-1, 1]) {
      k.box(0.19, 0.71, 0.06, [sign * 0.41, 0.38, 0.065], '#285962');
      for (let n = 0; n < 5; n++)
        k.box(0.155, 0.086, 0.035, [sign * 0.41, 0.15 + n * 0.115, 0.1], '#468779', { r: [-0.24, 0, 0] });
    }
}

// Narrow beams follow the open rim, with no hanging arch ends between posts.
export function deck(k: Kit, town: Town, i: number, f: number, y: number) {
  k.box(S, 0.16, S, [0, y - 0.08, 0], C.cream);
  for (let d = 0; d < 4; d++)
    if (!town.hasAt(i, d, f)) {
      k.at([0, y, 0], d * Q, () => {
        k.box(S, 0.14, 0.16, [0, -0.205, H - 0.04], '#34465a');
        k.box(S, 0.045, 0.19, [0, -0.285, H - 0.04], '#596579');
      });
    }
}
