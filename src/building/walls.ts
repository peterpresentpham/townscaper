import * as THREE from 'three';
import { Kit, type Tint, type Vec3, type Warp } from '../render/kit';
import { Surface } from '../render/surfaces';
import { S } from '../core/grid';
import type { Town } from '../core/town';

const H = S / 2;
// Distance trimmed from both walls at an open corner, in world units.
export const CORNER_CUT = 0.36;

/** Rigid axes of a wall: x runs along it, z points outward, both in world units. */
export interface WallFrame {
  length: number;
  place: Warp;
}

function frameBetween([ax, az]: readonly number[], [bx, bz]: readonly number[]): WallFrame {
  const length = Math.hypot(bx - ax, bz - az);
  const tx = (bx - ax) / length,
    tz = (bz - az) / length;
  return {
    length,
    place: (x, z) => [(ax + bx) / 2 + tx * x - tz * z, (az + bz) / 2 + tz * x + tx * z],
  };
}

// Cells keep the same warp function for good, so each frame is computed once.
const frames = new WeakMap<Warp, WallFrame[]>();
export function wallFrame(warp: Warp, dir: number): WallFrame {
  let all = frames.get(warp);
  if (!all) {
    all = [0, 1, 2, 3].map((d) => {
      const c = [1, 0, -1, 0][d],
        s = [0, 1, 0, -1][d];
      const at = (u: number) => warp(c * u + s * H, c * H - s * u);
      return frameBetween(at(-H), at(H));
    });
    frames.set(warp, all);
  }
  return all[dir];
}

/** Whether the corner between side `dir` and the next side touches no other house on this floor. */
export function isCut(town: Town, i: number, dir: number, f: number) {
  // Same vertex order as Town.grid[i].corners.
  const owners = town.grid[i].corners[[2, 1, 0, 3][dir & 3]];
  return town.has(i, f) && owners.every((n) => n === i || !town.has(n, f));
}

export function cornerFrame(warp: Warp, dir: number): WallFrame {
  const a = wallFrame(warp, dir),
    b = wallFrame(warp, (dir + 1) % 4);
  return frameBetween(a.place(a.length / 2 - CORNER_CUT, 0), b.place(CORNER_CUT - b.length / 2, 0));
}

export function polygons(k: Kit, vertices: Vec3[], color: string, surface: Surface, tint?: Tint, courses?: Vec3) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices.flat(), 3));
  k.add(g, color, { surface, jitter: 0, tint, courses });
}

// Bevelled wall strips, plus the small ledges left where a bevel starts or stops between floors.
export function cutCorners(
  k: Kit,
  town: Town,
  i: number,
  f: number,
  y: number,
  height: number,
  color: string,
  shade: Tint,
  strip: (width: number) => void,
) {
  const warp = town.warpOf(i);
  for (let d = 0; d < 4; d++) {
    const cut = isCut(town, i, d, f);
    const frame = cornerFrame(warp, d);
    const w = frame.length / 2;
    if (cut) {
      const sx = [1, 1, -1, -1][d] * (H - 0.18),
        sz = [1, -1, -1, 1][d] * (H - 0.18);
      k.on(frame.place, y, () => {
        const tint: Tint = (c, _, v) => shade(c, sx, v - height / 2, sz);
        const quad: Vec3[] = [
          [-w, 0, 0],
          [w, 0, 0],
          [w, height, 0],
          [-w, 0, 0],
          [w, height, 0],
          [-w, height, 0],
        ];
        polygons(k, quad, color, Surface.Lime, tint);
        strip(frame.length);
      });
    }
    if (!town.has(i, f + 1) || isCut(town, i, d, f + 1) === cut) continue;
    const next = wallFrame(warp, d);
    k.on(next.place, y + height, () => {
      // Corner vertex and the two bevel ends, expressed in the axes of side d.
      const [ox, oz] = next.place(0, 0),
        [ux, uz] = next.place(1, 0);
      const local = ([px, pz]: readonly number[]): Vec3 => {
        const dx = px - ox,
          dz = pz - oz,
          tx = ux - ox,
          tz = uz - oz;
        return [dx * tx + dz * tz, 0, dz * tx - dx * tz];
      };
      polygons(k, [local(frame.place(-w, 0)), [next.length / 2, 0, 0], local(frame.place(w, 0))], color, Surface.Plain);
    });
  }
}
