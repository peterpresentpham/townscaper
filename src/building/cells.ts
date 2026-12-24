import type { FacadeDetail } from './facadeDetail';
import { piercedWall, insert, skirting } from './openings';
import { floorLayout, isStreet } from './facadeLayout';
import { spill } from './spill';
import { underside } from './underside';
import { cutCorners } from './walls';
import { upperFace } from './facades';
import { crown } from './towers';
import { laundry, quayside, shopSign, vine } from './life';
import { casement, districtRoof } from './architecture';
import { Surface } from '../render/surfaces';
// Luật tự ghép: nhìn 4 ô bên cạnh rồi quyết định dựng mảnh nào.
import * as THREE from 'three';
import type { Kit, Tint } from '../render/kit';
import { C, arch, wall } from './pieces';
import type { Cell } from '../core/cell';
import { S, hash } from '../core/grid';
import type { Town } from '../core/town';

const G = 2.55,
  U = 2.1,
  H = S / 2,
  Q = Math.PI / 2;
export type Feature = 'pier' | 'courtyard' | 'garden' | 'tall' | 'overpass' | 'stilts';
export const FEATURE_COUNT = 6;
export const floorY = (f: number) => (f ? G + (f - 1) * U : 0);
const isWet = (c?: Cell) => c?.t === 'water' || c?.t === 'bridge';

// Gốc ở giữa cạnh ô, +z hướng ra ngoài
const side = (k: Kit, dir: number, y: number, fn: () => void) =>
  k.at(
    [
      [0, y, H],
      [H, y, 0],
      [0, y, -H],
      [-H, y, 0],
    ][dir] as [number, number, number],
    dir * Q,
    fn,
  );

// Shared corners get the same sky visibility on both sides of a floor seam.
// Only sample cells already invalidated by the editing neighbourhood.
function courtyardShade(town: Town, i: number, floor: number): Tint {
  const shade = (level: number) =>
    town.grid[i].corners.map((owners) => {
      let blocked = 0;
      for (const owner of owners) {
        if (town.has(owner, level)) blocked += 1;
        if (town.has(owner, level + 1)) blocked += 0.4;
      }
      // A straight facade has two occupied quadrants. Darken re-entrant corners.
      const open = floor < 0 ? 0 : owners.length * 0.5;
      return Math.min(1, Math.max(0, (blocked - open) / 2.5));
    });
  const low = shade(Math.max(0, floor));
  const high = floor < 0 ? low : shade(floor + 1);
  return (color, x, y, z) => {
    const u = x / S + 0.5,
      v = z / S + 0.5;
    const t = floor < 0 ? 0 : y / (floor ? U : G) + 0.5;
    const blend = (a: number[]) => (1 - v) * ((1 - u) * a[0] + u * a[1]) + v * ((1 - u) * a[3] + u * a[2]);
    const amount = (1 - t) * blend(low) + t * blend(high);
    color.r *= 1 - 0.47 * amount;
    color.g *= 1 - 0.35 * amount;
    color.b *= 1 - 0.15 * amount;
  };
}

function quay(k: Kit, town: Town, i: number) {
  k.box(S, 1.58, S, [0, -0.9, 0], C.stone, { surface: Surface.Stone });
  k.box(S, 0.16, S, [0, -0.08, 0], '#d2bba3', {
    surface: Surface.Paving,
    tint: courtyardShade(town, i, -1),
    jitter: 0,
  });
  if (!town.has(i, 0)) k.slab(S, S);
  for (let d = 0; d < 4; d++) {
    const n = town.at(i, d);
    if (n && !isWet(n)) continue;
    side(k, d, 0, () => {
      k.box(S, 1.26, 0.32, [0, -0.82, 0.06], '#a29387', { surface: Surface.Stone });
      // A hair longer than the stone, or their ends would lie in one plane and flicker.
      k.box(S + 0.012, 0.25, 0.44, [0, -0.14, 0.12], '#b9664f');
      k.box(S + 0.016, 0.095, 0.49, [0, -0.31, 0.1], C.iron);
      k.box(S + 0.012, 0.09, 0.55, [0, -1.31, 0.12], '#93a29a', { surface: Surface.Stone });
      if (!town.has(i, 0) && n?.t !== 'bridge') {
        for (let j = -2; j <= 2; j++) k.box(0.045, 0.48, 0.045, [j * 0.72, 0.23, 0.13], C.iron);
        k.box(S, 0.052, 0.052, [0, 0.47, 0.13], C.iron);
        quayside(k, town, i, d);
      }
    });
  }
}

function yard(k: Kit, town: Town, i: number): Feature | null {
  const enclosed = [0, 1, 2, 3].filter((d) => town.hasAt(i, d, 0)).length >= 3;
  if (town.has(i, 1)) return null;
  if (!enclosed && hash(i, 18) > 0.31) {
    const edge = [0, 1, 2, 3].find((d) => town.at(i, d)?.t === 'water');
    if (edge !== undefined && hash(i, 14) > 0.31)
      side(k, edge, 0, () => {
        for (const x of [-0.62, 0.62]) k.box(0.09, 0.48, 0.39, [x, 0.24, -0.62], C.iron);
        for (const z of [-0.45, -0.62, -0.79]) k.box(1.68, 0.08, 0.14, [0, 0.49, z], '#a56745');
        for (const x of [-0.62, 0.62]) k.box(0.06, 0.48, 0.06, [x, 0.69, -0.41], C.iron);
        k.box(1.68, 0.21, 0.06, [0, 0.83, -0.43], '#b87554');
        k.at([0.38, 0.53, -0.62], hash(i, 82) < 0.5 ? 1.2 : -0.5, () => k.nook([0, 0, 0], 'lie'));
        k.stands([0, 0, -0.62], 1.5, 0.36);
        for (const x of [-0.62, 0.62]) k.stands([x, 0, -0.62], 0.02, 0.32);
        k.add(new THREE.TorusGeometry(0.24, 0.064, 6, 20), '#f56338', { p: [1.06, -0.62, 0.27] });
      });
    return null;
  }
  k.box(1.55, 0.2, 1.55, [0, 0.1, 0], C.cream);
  k.box(1.4, 0.08, 1.4, [0, 0.21, 0], '#78b973');

  k.stands([0, 0, 0], 1.55);
  k.plant('tree', [0, 0, 0]);
  return enclosed ? 'courtyard' : 'garden';
}

export function buildCell(
  k: Kit,
  town: Town,
  i: number,
  ridge: (y: number) => void,
  depth = 0.14,
  detail?: FacadeDetail,
): Feature[] {
  const found: Feature[] = [],
    cell = town.cells[i];
  if (!isWet(cell)) {
    quay(k, town, i);
    if (!town.has(i, 0)) {
      const feature = yard(k, town, i);
      if (feature) found.push(feature);
    }
  } else if (cell.t === 'bridge') {
    const alongX = isStreet(town.at(i, 1)) || isStreet(town.at(i, 3));
    k.at([0, 0, 0], alongX ? Q : 0, () => {
      k.slab(2.4, S);
      k.box(2.4, 0.3, S + 0.012, [0, -0.15, 0], C.cream, { surface: Surface.Paving });
      for (const sign of [-1, 1])
        k.at([sign * 1.12, 0, 0], sign * Q, () => {
          const arch = new THREE.Shape();
          arch.moveTo(-H, -0.15);
          arch.lineTo(H, -0.15);
          arch.lineTo(H, -1.5);
          arch.quadraticCurveTo(0, 0.67, -H, -1.5);
          arch.closePath();
          k.add(new THREE.ExtrudeGeometry(arch, { depth: 0.18, bevelEnabled: false }), C.stone, {
            surface: Surface.Stone,
            p: [0, 0, -0.09],
          });
        });
      for (const x of [-1.12, 1.12]) {
        k.box(0.08, 0.08, S, [x, 0.53, 0], C.iron);
        for (const z of [-1.38, 0, 1.38]) k.box(0.1, 0.58, 0.1, [x, 0.26, z], C.iron);
      }
    });
    found.push('pier');
  }
  laundry(k, town, i, floorY(1));
  cell.rooms.forEach((tone, f) => {
    if (tone === null) return;
    const y = floorY(f),
      faces = floorLayout(town, i, f);
    const height = f ? U : G,
      shade = courtyardShade(town, i, f);
    if (!depth) k.at([0, y, H], 0, () => wall(k, S, height, S, C.walls[tone], shade));
    else if (!town.has(i, f + 1)) {
      // The floor below and the deck already close the underside.
      k.add(new THREE.PlaneGeometry(S, S), C.walls[tone], { p: [0, y + height, 0], r: [-Q, 0, 0] });
    }
    if (f && !town.has(i, f - 1)) {
      underside(k, town, i, f, y, C.walls[tone]);
      found.push(isWet(cell) ? 'stilts' : 'overpass');
    }
    if (depth)
      cutCorners(k, town, i, f, y, height, C.walls[tone], shade, (width) => {
        if (!f) k.box(width, 0.24, 0.08, [0, 0.12, 0], C.cream);
        else if (f % 3 === 0) k.box(width, 0.09, 0.115, [0, 0.065, 0], C.cream);
      });
    for (const face of faces)
      k.on(face.frame.place, y, () => {
        detail?.add(face, y);
        if (depth) vine(k, town, i, face, f, height);
        if (depth) piercedWall(k, face, height, C.walls[tone], shade);
        for (const o of face.openings)
          k.at([o.x, o.y, 0], 0, () => {
            if (depth && !o.door && o.shape !== 'round')
              k.sill([0, -0.1, 0], hash(i, face.d, f, Math.round(9 * o.x), 73));
            if (!o.door && f < 2 && !town.hasAt(i, face.d, 0)) spill(k, town, i, face, o);
            // On the doorstep, or lengthways on a sill that carries no flowers.
            if (o.door) k.nook([-0.3, 0, 0.2], 'sit');
            else if (depth && o.shape !== 'round' && f < 3 && !(face.planter && face.accent === o))
              k.at([0, 0.015, 0.09], hash(i, face.d, f, 83) < 0.5 ? Q : -Q, () => k.nook([0, 0, 0], 'lie'));
            if (depth) insert(k, o, depth);
            else if (o.door) arch(k, true);
            else casement(k, o.glow < 0.3, o.shutters);
          });
        if (f) {
          upperFace(k, face, f, tone);
          return;
        }
        if (depth) skirting(k, face);
        else k.box(face.frame.length, 0.24, 0.08, [0, 0.12, 0], C.cream);

        if (face.entrance) {
          shopSign(k, i, face);
          const { lampX } = face;
          k.box(0.095, 0.19, 0.27, [lampX, 1.54, 0.13], C.iron);
          k.add(new THREE.SphereGeometry(0.112, 24, 16), '#ffe5aa', { p: [lampX, 1.6, 0.26], glow: true });
          for (const sign of [-1, 1])
            k.add(new THREE.CylinderGeometry(0.071, 0.08, 0.036, 16), C.iron, {
              p: [lampX, 1.6 + sign * 0.098, 0.26],
            });
          k.lamp([lampX, 1.6, 0.69]);
        }
      });
    if (town.has(i, f + 1)) return;
    const isolated = ![0, 1, 2, 3].some((d) => town.hasAt(i, d, f));
    if (isolated && (f >= 3 || (f > 0 && hash(i, 47) < 0.33))) {
      k.at([0, floorY(f + 1), 0], 0, () => {
        crown(k, town, i, f, tone);
      });
      return;
    }
    if (f === cell.rooms.length - 1) ridge(floorY(f + 1) + 1.42);
    k.at([0, floorY(f + 1), 0], 0, () => districtRoof(k, town, i, f, C.walls[tone]));
  });
  if (cell.rooms.length >= 4 && cell.rooms.slice(0, 4).every((v) => v !== null)) found.push('tall');
  return found;
}
