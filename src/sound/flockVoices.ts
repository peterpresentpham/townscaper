import type { Vector3 } from 'three';
import { resting, type Bird } from '../birds/bird';
import { cry } from './gulls';
import { between, chance, pick, type Stage } from './stage';

/** Seconds between two cries by day, and between a cry and an answer. */
const GAP: [number, number] = [9, 32],
  REPLY: [number, number] = [0.3, 1.6];

/** Now and then one of the gulls calls from where it is, and sometimes another answers. */
export function createGullVoices(stage: Stage, out: AudioNode) {
  let next = -1;
  return {
    /** `hush` keeps them quiet: 1 at night and in a storm. */
    tick(
      t: number,
      ahead: number,
      birds: Bird[],
      hear: (spot: Vector3, reach: number) => { side: number; near: number },
      hush: number,
    ) {
      if (next < 0 || next < t - 1) next = t + between(2, 8);
      if (next > t + ahead) return;
      const at = next;
      next = at + between(...GAP) * (1 + 3 * hush);
      const awake = birds.filter((b) => b.asleep < 0.4);
      if (!awake.length || chance() < hush * 0.85) return;
      const flying = awake.filter((b) => !resting(b)),
        caller = pick(flying.length ? flying : awake),
        { side, near } = hear(caller.pos, 12);
      const long = cry(stage, out, at, side, near);
      if (awake.length > 1 && chance() < 0.4) {
        const other = pick(awake.filter((b) => b !== caller)),
          heard = hear(other.pos, 12);
        cry(stage, out, at + long + between(...REPLY), heard.side, heard.near * 0.8);
      }
    },
  };
}
