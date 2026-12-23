import * as THREE from 'three';
import { hash, type Pt } from '../core/grid';
import { planSupports, type Post } from '../core/supports';
import type { Town } from '../core/town';
import { waterline } from '../environment/sea';
import { Kit, type Materials, type Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { floorY } from './cells';
import { postTop, STEEL, strut } from './underside';
import { cornerFrame, isCut } from './walls';

/** Width of a post, and how much is added for every unit of height. */
const WIDE = 0.27,
  STOUTER = 0.006;
/** How far the slanting braces reach from the post, down and along the girder. */
const BRACE = 0.72;
/** Ladders only make sense on posts at least this high, and only some get one. */
const LADDER = { from: 3, share: 0.25, step: 0.3 };

/** Where a post stands: under the bevelled corner, or just inside a straight rim. */
function footOf(town: Town, { point: [x, z], owners, floor }: Post, wide: number) {
  const above = owners.filter((i) => town.has(i, floor));
  const dir = above.length === 1 ? [2, 1, 0, 3][town.grid[above[0]].corners.indexOf(owners)] : -1;
  if (dir >= 0 && isCut(town, above[0], dir, floor)) {
    const { place } = cornerFrame(town.warpOf(above[0]), dir),
      [px, pz] = place(0, -wide / 2),
      [ox, oz] = place(0, 1 - wide / 2);
    return {
      x: px,
      z: pz,
      turn: Math.atan2(ox - px, oz - pz),
      top: floorY(floor) - postTop(town, above[0], dir, floor),
    };
  }
  let inX = 0,
    inZ = 0;
  for (const i of above) {
    const [cx, cz] = town.warpOf(i)(0, 0);
    inX += cx - x;
    inZ += cz - z;
  }
  const far = Math.hypot(inX, inZ) || 1,
    into = wide / 2 - 0.02;
  return {
    x: x + (inX / far) * into,
    z: z + (inZ / far) * into,
    turn: Math.atan2(-inX, -inZ),
    top: floorY(floor) - 0.44,
  };
}

// World space keeps posts square even on skewed waterfront lots.
export function createPiers(scene: THREE.Scene, mats: Materials) {
  let group = new THREE.Group(),
    feet: Pt[] = [],
    built = '';
  /** Returns where posts stand in the sea. */
  return (town: Town): Pt[] => {
    const all = planSupports(town).map((post) => {
      const wide = WIDE + STOUTER * (floorY(post.floor) - floorY(Math.max(0, post.base)));
      return { post, wide, ...footOf(town, post, wide) };
    });
    // Most changes to a town leave its posts alone.
    const plan = all
      .map(({ post, x, z, top }) =>
        [x, z, top, post.floor, post.base, ...post.ties.map((t) => t.floors.join('+'))].join(),
      )
      .join(';');
    if (plan === built) return feet;
    built = plan;
    const k = new Kit(53);
    /** Posts with a ladder, and those next to one. */
    const climbed = new Set<Post>();
    const known = new Map(all.map((p) => [p.post, p]));
    for (const { post, wide, x, z, turn, top } of all) {
      const wet = post.base < 0,
        bottom = wet ? waterline - 0.3 : floorY(post.base),
        height = top - bottom,
        middle = (top + bottom) / 2;
      k.at([x, 0, z], turn, () => {
        // Two plates and a web between them, as rolled steel comes.
        for (const side of [-1, 1])
          k.box(wide, height, 0.06, [0, middle, side * (wide / 2 - 0.03)], STEEL.face, { jitter: 0.02 });
        k.box(wide * 0.5, height, wide - 0.1, [0, middle, 0], STEEL.hollow, { jitter: 0 });
        k.box(wide + 0.13, 0.07, wide + 0.13, [0, top - 0.035, 0], STEEL.plate);
        if (wet) {
          // A block of stone keeps the steel out of the waves.
          k.box(wide + 0.3, 0.62, wide + 0.3, [0, waterline - 0.06, 0], '#8b8f8c', { surface: Surface.Stone });
          k.box(wide + 0.2, 0.06, wide + 0.2, [0, waterline + 0.28, 0], STEEL.plate);
        } else {
          k.box(wide + 0.22, 0.1, wide + 0.22, [0, bottom + 0.05, 0], STEEL.plate);
        }
        const taken = post.ties.some(({ to }) => climbed.has(to));
        if (!taken && height > LADDER.from && hash(...post.owners, post.floor, 91) < LADDER.share) {
          climbed.add(post);
          for (const { to } of post.ties) climbed.add(to);
          const out = wide / 2 + 0.13,
            low = wet ? waterline + 0.35 : bottom + 0.2;
          for (const side of [-1, 1]) k.box(0.028, top - low, 0.028, [side * 0.13, (top + low) / 2, out], STEEL.hollow);
          for (let y = low + 0.15; y < top; y += LADDER.step) k.box(0.26, 0.026, 0.026, [0, y, out], STEEL.hollow);
          for (let y = low + 0.3; y < top; y += 1.5) k.box(0.05, 0.04, 0.14, [0, y, out - 0.07], STEEL.face);
        }
      });
      const arched = floorY(post.floor) - top > 1;
      if (!arched)
        for (const [u, v] of post.arms) {
          const [px, pz] = post.point,
            far = Math.hypot(u - px, v - pz),
            [dx, dz] = [(u - px) / far, (v - pz) / far];
          const reach = Math.min(BRACE, height * 0.4);
          strut(k, [x, top - reach, z], [x + dx * reach, top - 0.01, z + dz * reach], 0.12, STEEL.face);
        }
      for (const { to, floors } of post.ties) {
        const end = known.get(to)!;
        // One tie for every second floor, counted from the top.
        for (const f of floors.filter((f) => (post.floor - f) % 2 === 0))
          tie(k, [x, floorY(f), z], [end.x, floorY(f), end.z]);
      }
    }
    scene.remove(group);
    for (const mesh of group.children) if (mesh instanceof THREE.Mesh) mesh.geometry.dispose();
    group = k.build(mats);
    scene.add(group);
    feet = all.filter(({ post }) => post.base < 0).map(({ x, z }): Pt => [x, z]);
    return feet;
  };
}

/** A beam between two posts, held up by a slanting strut at either end. */
function tie(k: Kit, a: Vec3, b: Vec3) {
  strut(k, a, b, 0.15, STEEL.face);
  const far = Math.hypot(b[0] - a[0], b[2] - a[2]),
    [dx, dz] = [(b[0] - a[0]) / far, (b[2] - a[2]) / far],
    reach = Math.min(0.6, far * 0.3);
  for (const [[x, y, z], way] of [
    [a, 1],
    [b, -1],
  ] as const)
    strut(k, [x, y - reach, z], [x + way * dx * reach, y - 0.05, z + way * dz * reach], 0.11, STEEL.face);
}
