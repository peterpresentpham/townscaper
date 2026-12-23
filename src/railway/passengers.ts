import * as THREE from 'three';
import { rng } from '../render/kit';
import type { Crowd, Guest, Pair } from './crowd';
import type { Figure } from './figures';
import type { GhostPaint } from './ghost';
import { CAR, Y } from './style';

const SEAT = Y.floor + 0.41;
/** Height of the hips of somebody who stands, above the floor. */
export const HIPS = 0.88;
/** How often each kind of traveller comes along, out of all of them. */
const MIX: [Figure, number][] = [
  ['gentleman', 0.22],
  ['lady', 0.2],
  ['traveller', 0.19],
  ['sleeper', 0.13],
  ['worker', 0.11],
  ['elder', 0.09],
  ['child', 0.06],
];
/** From one seat to the next, and how many seats are taken. */
const SEATS = { apart: 0.66, taken: 0.56 };
/** Closer than this, in units, the finely modelled figures are shown. */
const CLOSE = 34;

/** Who sits where in one carriage. Heights are above the rails. */
export function seats(seed: number): Guest[] {
  const r = rng(seed),
    bench = CAR.length - 4.1,
    side = CAR.width / 2 - 0.38,
    guests: Guest[] = [];
  let last: Figure | undefined;
  const take = (who: Figure, at: Guest['at'], turn: number) =>
    guests.push({
      who,
      at,
      turn: turn + 0.12 * (r() - 0.5),
      size: who === 'child' ? 0.74 : 0.95 + 0.08 * r(),
      mirrored: r() < 0.5,
      tone: Math.floor(r() * 5),
      phase: r() * 6.28,
    });
  for (const z of [-1, 1])
    for (let x = -bench / 2 + 0.35; x < bench / 2 - 0.2; x += SEATS.apart) {
      if (r() > SEATS.taken) continue;
      const pick = () => {
        let left = r();
        return MIX.find(([, share]) => (left -= share) < 0)?.[0] ?? 'gentleman';
      };
      // No two of a kind side by side.
      let who = pick();
      while (who === last) who = pick();
      last = who;
      take(who, [x + 0.08 * r(), SEAT, z * side], z > 0 ? Math.PI : 0);
    }
  // Someone stands near a door.
  const end = r() < 0.5 ? -1 : 1;
  take('standing', [end * (bench / 2 + 0.35), Y.floor + HIPS, -0.2], 0.5 * end);
  return guests;
}

/** Has the figures modelled on another thread. */
export function summon(groups: Guest[][]) {
  const worker = new Worker(new URL('./crowdWorker.ts', import.meta.url), { type: 'module' });
  worker.postMessage(groups);
  return new Promise<Pair[]>((done) => {
    worker.onmessage = ({ data }: MessageEvent<Pair[]>) => {
      done(data);
      worker.terminate();
    };
  });
}

/** A crowd as shadows. Drawn after the line behind them and before the glass in front. */
export function shadows([near, far]: Pair, paint: GhostPaint) {
  const lod = new THREE.LOD();
  const add = (crowd: Crowd, from: number) => {
    const shape = new THREE.BufferGeometry(),
      group = new THREE.Group();
    for (const name of ['position', 'normal', 'shade', 'life'] as const)
      shape.setAttribute(name, new THREE.BufferAttribute(crowd[name], name === 'life' ? 2 : 3));
    shape.setIndex(new THREE.BufferAttribute(crowd.index, 1));
    for (const [n, material] of [paint.depth, paint.shadow].entries()) {
      const mesh = new THREE.Mesh(shape, material);
      mesh.renderOrder = n + 1;
      group.add(mesh);
    }
    lod.addLevel(group, from);
  };
  add(near, 0);
  add(far, CLOSE);
  return lod;
}
