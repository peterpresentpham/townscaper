import * as THREE from 'three';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { C } from './pieces';
import { S, hash, type Town } from '../core/town';

const H = S / 2,
  Q = Math.PI / 2;
function triangles(k: Kit, vertices: Vec3[], color: string, surface: Surface) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
  k.add(g, color, { surface, jitter: 0 });
}

// A common ridge height and identical edge profiles let bends and T junctions meet exactly.
export function districtRoof(k: Kit, town: Town, i: number, f: number, color: string) {
  const links = [0, 1, 2, 3].filter((d) => town.hasAt(i, d, f) && !town.hasAt(i, d, f + 1));
  const end = links.length === 1 ? (links[0] + 2) % 4 : -1;
  const axis = hash(i, 23) < 0.5 ? 0 : 1;
  const high = 1.35;
  const tile = color === C.walls[1] || color === C.walls[4] ? '#d7744e' : '#b94f42';
  for (let d = 0; d < 4; d++)
    k.at([0, 0, 0], d * Q, () => {
      const a: Vec3 = [-H, 0.08, H],
        b: Vec3 = [H, 0.08, H],
        peak: Vec3 = [0, high, 0],
        mid: Vec3 = [0, high, H];
      const gable = (end === d || (!links.length && d % 2 === axis)) && !town.hasAt(i, d, f + 1);
      if (links.includes(d) || gable) {
        triangles(k, [a, mid, peak, mid, b, peak], tile, Surface.Tile);
        for (let n = 0; n < 5; n++) {
          k.rod([0, high, (n * H) / 5], [0, high, ((n + 1) * H) / 5], 0.066, '#dd8350');
          k.rod([0, high, (n * H) / 5], [0, high, (n * H) / 5 + 0.028], 0.074, '#a7563a');
        }
        if (gable) {
          triangles(k, [a, b, mid, [-H, 0, H], [H, 0, H], b, [-H, 0, H], b, a], color, Surface.Lime);
          for (const v of [a, b]) k.rod(v, mid, 0.079, C.cream);
          k.add(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 12), C.cream, { p: [0, 0.48, H + 0.035], r: [Q, 0, 0] });
          k.add(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), C.iron, { p: [0, 0.48, H + 0.05], r: [Q, 0, 0] });
        }
      } else {
        triangles(k, [a, b, peak], tile, Surface.Tile);
        // Sloped skylight follows the pitch of the exposed roof plane.
        if (!town.hasAt(i, d, f + 1) && hash(i, d, 53) < 0.34 && !(d === 2 && hash(i, 77) < 0.48)) {
          const pitch = Math.atan2(high - 0.08, H);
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
        k.box(S + 0.08, 0.12, 0.18, [0, 0.045, H], '#773e46');
        k.beam(S + 0.08, 0.07, 0.15, [0, -0.05, H], C.cream, 0.014);
      }
    });
  if (hash(i, 77) < 0.48) {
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
