import * as THREE from 'three';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { S } from '../core/grid';
import type { Town } from '../core/town';
import { C } from './pieces';
import { CORNER_CUT, cornerFrame, isCut, polygons, wallFrame } from './walls';

/** Painted steel: the faces, the hollows between them, and what is bolted on. */
export const STEEL = { face: '#5c6e85', hollow: '#38485e', plate: '#6d7f95' };
/** Height of the stone course under the walls, of the steel girder below it, and how deep the girder is. */
const COURSE = 0.08,
  GIRDER = 0.36,
  DEEP = 0.2;
/** Brick arches: how far they reach down, how thick they are, and how wide their legs. */
const ARCH = { drop: 1.2, thick: 0.3, leg: 0.17, rise: 0.8 };
const FLANGE = 0.055;

/**
 * What holds a corner of a floor with nothing below: the wall of the house next to it, a post under a corner that
 * stands out, or only the girder that runs on past it. Corners are counted like in `isCut`.
 */
type Hold = 'wall' | 'post' | 'none';
function holdOf(town: Town, i: number, dir: number, f: number): Hold {
  const owners = town.grid[i].corners[[2, 1, 0, 3][dir & 3]];
  if (owners.some((n) => town.has(n, f - 1))) return 'wall';
  return isCut(town, i, dir, f) ? 'post' : 'none';
}
const isOpen = (town: Town, i: number, d: number, f: number) => !town.hasAt(i, d, f) && !town.hasAt(i, d, f - 1);
const isFree = (town: Town, i: number, f: number) => town.has(i, f) && !town.has(i, f - 1);

/** A gap of one cell beside a house is closed with a brick arch. Longer ones need steel. */
function besideWall(town: Town, i: number, d: number, f: number) {
  if (!isOpen(town, i, d, f)) return false;
  // The roof of a room further down would stick through it.
  if (f > 1 && town.has(i, f - 2)) return false;
  const ends = [holdOf(town, i, d + 3, f), holdOf(town, i, d, f)];
  return !ends.includes('none') && ends.includes('wall');
}
function isArched(town: Town, i: number, d: number, f: number) {
  if (besideWall(town, i, d, f)) return true;
  // The front between two such arches gets one as well.
  return isOpen(town, i, d, f) && [1, 3].every((turn) => besideWall(town, i, (d + turn) % 4, f));
}

/** How far below the floor a post under this corner ends. */
export function postTop(town: Town, i: number, dir: number, f: number) {
  return isArched(town, i, dir, f) || isArched(town, i, (dir + 1) % 4, f) ? ARCH.drop + 0.07 : COURSE + GIRDER;
}

/** A brick arch from `from` to `to`, seen from outside with its face at z = 0. */
function archway(k: Kit, from: number, to: number, legs: [number, number], color: string) {
  const { drop, thick, rise } = ARCH,
    left = from + legs[0],
    right = to - legs[1],
    middle = (left + right) / 2,
    half = (right - left) / 2;
  const wall = new THREE.Shape();
  wall.moveTo(from, 0);
  wall.lineTo(from, -drop);
  // A little wider than the stone band, whose inside is the one to be seen.
  wall.lineTo(left - 0.03, -drop);
  wall.absellipse(middle, -drop, half + 0.03, rise + 0.03, Math.PI, 0, true);
  wall.lineTo(to, -drop);
  wall.lineTo(to, 0);
  wall.closePath();
  k.add(new THREE.ExtrudeGeometry(wall, { depth: thick, curveSegments: 18, bevelEnabled: false }), color, {
    p: [0, 0, -thick],
    surface: Surface.Lime,
    jitter: 0,
  });
  // It springs from a stone on either side.
  for (const x of [left - ARCH.leg / 2, right + ARCH.leg / 2])
    k.box(ARCH.leg + 0.12, 0.1, thick + 0.12, [x, -drop - 0.02, -thick / 2], C.cream);
  // A band of pale stone follows the opening, like round the windows.
  const band = new THREE.Shape();
  band.absellipse(middle, -drop, half + 0.12, rise + 0.12, Math.PI, 0, true);
  band.lineTo(right, -drop);
  band.absellipse(middle, -drop, half, rise, 0, Math.PI, false);
  band.closePath();
  k.add(new THREE.ExtrudeGeometry(band, { depth: thick + 0.07, curveSegments: 18, bevelEnabled: false }), C.cream, {
    p: [0, 0, -thick - 0.035],
    jitter: 0.02,
  });
}

/** A steel beam with a hollow side, from `from` to `to` along a wall. */
function girder(k: Kit, from: number, to: number) {
  const w = to - from,
    x = (from + to) / 2,
    web = GIRDER - 2 * FLANGE;
  k.box(w, FLANGE, DEEP, [x, -COURSE - FLANGE / 2, 0.03 - DEEP / 2], STEEL.face);
  k.box(w, web, 0.06, [x, -COURSE - GIRDER / 2, -0.07], STEEL.hollow);
  k.box(w, FLANGE, DEEP, [x, -COURSE - GIRDER + FLANGE / 2, 0.03 - DEEP / 2], STEEL.face);
  // Ribs keep the thin web from folding.
  const ribs = Math.max(2, Math.round(w / 0.8));
  for (let n = 0; n <= ribs; n++) {
    const at = from + 0.03 + ((w - 0.06) * n) / ribs;
    k.box(0.05, web, 0.12, [at, -COURSE - GIRDER / 2, -0.035], STEEL.face);
  }
}
/** Where a girder ends at a house, a stone and a slanting strut take its weight. */
function bracket(k: Kit, x: number, way: number) {
  const foot: Vec3 = [x - way * 0.3, -1.2, -0.1],
    head: Vec3 = [x + way * 0.62, -COURSE - GIRDER, -0.1];
  strut(k, foot, head, 0.13, STEEL.face);
  k.box(0.34, 0.16, 0.26, [x - way * 0.22, -1.2, -0.1], C.cream);
}
/** A square bar between two points. */
export function strut(k: Kit, a: Vec3, b: Vec3, wide: number, color: string) {
  const from = new THREE.Vector3(...a),
    along = new THREE.Vector3(...b).sub(from),
    long = along.length();
  const y = along.divideScalar(long),
    x = new THREE.Vector3(y.z, 0, -y.x).normalize(),
    z = new THREE.Vector3().crossVectors(x, y);
  const matrix = new THREE.Matrix4().makeBasis(x, y, z).setPosition(from.addScaledVector(y, long / 2));
  k.add(new THREE.BoxGeometry(wide, long, wide), color, { matrix });
}

/** The floor of a room with nothing below it, and all that carries its rim. The posts are in piers.ts. */
export function underside(k: Kit, town: Town, i: number, f: number, y: number, color: string) {
  const warp = town.warpOf(i),
    drop = f && isFree(town, i, f) ? ARCH.drop : 0;
  const world = (x: number, z: number): [number, number] => [x, z];
  /** The rim, going round. Bevelled corners give two points. */
  const rim: Vec3[] = [];
  for (let d = 0; d < 4; d++) {
    const { length, place } = wallFrame(warp, d),
      cut = isCut(town, i, d, f);
    rim.push([...place(length / 2 - (cut ? CORNER_CUT : 0), 0)] as unknown as Vec3);
    if (cut) {
      const next = wallFrame(warp, (d + 1) % 4);
      rim.push([...next.place(CORNER_CUT - next.length / 2, 0)] as unknown as Vec3);
    }
  }
  const at = ([x, z]: readonly number[], h: number): Vec3 => [x, h, z],
    [mx, mz] = warp(0, 0);
  k.on(world, y, () =>
    polygons(
      k,
      rim.flatMap((p, n) => [at([mx, mz], -COURSE), at(p, -COURSE), at(rim[(n + 1) % rim.length], -COURSE)]),
      '#a98e74',
      Surface.Plain,
    ),
  );
  // Joists carry the boards from side to side.
  for (const x of [-0.8, 0, 0.8]) k.box(0.13, 0.17, S - 0.3, [x, y - COURSE - 0.08, 0], '#6d5347');

  for (let d = 0; d < 4; d++) {
    if (town.hasAt(i, d, f)) continue;
    const frame = wallFrame(warp, d),
      ends = [holdOf(town, i, d + 3, f), holdOf(town, i, d, f)],
      cuts = [isCut(town, i, d + 3, f), isCut(town, i, d, f)];
    const from = -frame.length / 2 + (cuts[0] ? CORNER_CUT : 0),
      to = frame.length / 2 - (cuts[1] ? CORNER_CUT : 0);
    k.on(frame.place, y, () => {
      const arched = isArched(town, i, d, f);
      // The wall runs down into an arch without a seam.
      if (!arched) k.box(to - from, COURSE, 0.12, [(from + to) / 2, -COURSE / 2, 0.005], C.cream);
      if (!isOpen(town, i, d, f)) return;
      if (arched) {
        // The house beside it has a bevelled corner. Run on into it, so no gap is left.
        const into = [(d + 3) % 4, (d + 1) % 4].map((side, n) =>
          ends[n] === 'wall' && town.hasAt(i, side, f - 1) ? CORNER_CUT : 0,
        );
        archway(k, from - into[0], to + into[1], [ARCH.leg + into[0], ARCH.leg + into[1]], color);
      } else {
        girder(k, from, to);
        if (ends[0] === 'wall') bracket(k, from, 1);
        if (ends[1] === 'wall') bracket(k, to, -1);
      }
    });
    if (!cuts[1]) continue;
    const corner = cornerFrame(warp, d),
      w = corner.length;
    k.on(corner.place, y, () => {
      const stands = holdOf(town, i, d, f) === 'post',
        arched = stands && postTop(town, i, d, f) > ARCH.drop;
      if (!arched) k.box(w + 0.03, COURSE, 0.12, [0, -COURSE / 2, 0.005], C.cream);
      if (!stands) return;
      if (arched) {
        k.box(w, drop, 0.4, [0, -drop / 2, -0.2], color, { surface: Surface.Lime, jitter: 0 });
        k.box(w + 0.1, 0.1, 0.52, [0, -drop - 0.02, -0.2], C.cream);
      } else k.box(w + 0.04, GIRDER, 0.36, [0, -COURSE - GIRDER / 2, 0.035 - 0.18], STEEL.face);
    });
  }
}
