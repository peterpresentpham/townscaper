import * as THREE from 'three';
import { sculpt, type Figure } from './figures';
import type { Skin } from './sculpt';

/** One figure and its place. */
export interface Guest {
  who: Figure;
  at: [number, number, number];
  turn: number;
  size: number;
  /** Swaps left and right, so that two of a kind differ. */
  mirrored: boolean;
  /** Which of `TONES` the coat has, and a number of its own that keeps it from swaying in step. */
  tone: number;
  phase: number;
}
/** Corners of a whole crowd. `life`: the phase of each figure, and the height above its hips. */
export interface Crowd {
  position: Float32Array;
  normal: Float32Array;
  shade: Float32Array;
  life: Float32Array;
  index: Uint32Array;
}
/** Every crowd in two versions: for a look from close by, and from afar. */
export type Pair = [near: Crowd, far: Crowd];
/** How much coarser the figures seen from afar are. */
const COARSE = 2.1;
/** Night blue, plum, sea green and brown, all nearly black. */
const TONES = ['#10131f', '#171223', '#0d1822', '#1a1318', '#121a1c'];
/** Folds, bands and bags. They only show from close by. */
const TOUCH = '#4a5270';

function crowdOf(guests: Guest[], skins: Map<Figure, Skin[]>): Crowd {
  const all = guests.map((guest) => ({ guest, skins: skins.get(guest.who)! })),
    parts = all.flatMap((a) => a.skins),
    corners = parts.reduce((sum, { tint }) => sum + tint.length, 0),
    crowd: Crowd = {
      position: new Float32Array(corners * 3),
      normal: new Float32Array(corners * 3),
      shade: new Float32Array(corners * 3),
      life: new Float32Array(corners * 2),
      index: new Uint32Array(parts.reduce((sum, { index }) => sum + index.length, 0)),
    };
  const touch = new THREE.Color(TOUCH),
    tone = new THREE.Color(),
    color = new THREE.Color();
  let c = 0,
    n = 0;
  for (const { guest, skins } of all) {
    const { at, turn, size, mirrored, phase } = guest,
      flip = mirrored ? -1 : 1,
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    tone.set(TONES[guest.tone % TONES.length]);
    for (const { position, normal, tint, index } of skins) {
      for (let i = 0; i < index.length; i += 3) {
        crowd.index[n++] = c + index[i];
        crowd.index[n++] = c + index[mirrored ? i + 2 : i + 1];
        crowd.index[n++] = c + index[mirrored ? i + 1 : i + 2];
      }
      for (let i = 0; i < tint.length; i++, c++) {
        const [x, y, z] = [position[3 * i] * flip, position[3 * i + 1], position[3 * i + 2]],
          [u, v, w] = [normal[3 * i] * flip, normal[3 * i + 1], normal[3 * i + 2]];
        crowd.position.set(
          [at[0] + size * (x * cos + z * sin), at[1] + size * y, at[2] + size * (z * cos - x * sin)],
          3 * c,
        );
        crowd.normal.set([u * cos + w * sin, v, w * cos - u * sin], 3 * c);
        color.lerpColors(tone, touch, tint[i]).toArray(crowd.shade, 3 * c);
        crowd.life.set([phase, y], 2 * c);
      }
    }
  }
  return crowd;
}

/** Models every figure that is asked for once, and puts the groups together. */
export function gather(groups: Guest[][]): Pair[] {
  const kinds = new Set(groups.flat().map((g) => g.who)),
    [near, far] = [1, COARSE].map((coarse) => new Map([...kinds].map((who) => [who, sculpt(who, coarse)])));
  return groups.map((guests) => [crowdOf(guests, near), crowdOf(guests, far)]);
}
