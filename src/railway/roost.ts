import * as THREE from 'three';
import type { createFlock } from '../birds/flock';
import { frameOf, poles } from './pole';

/** Seconds of the trip between which gulls sit on the poles: the horn before leaving sends them up. */
const FROM = -14,
  TO = 3.6;
/** How many poles beside the station get a gull. */
const MANY = 3;
/** Later than this in the evening the birds are asleep. */
const DARK = 0.7;

/** Gulls that land on the telegraph poles while the train stands at the station. */
export function createRoost(flock: ReturnType<typeof createFlock>) {
  const tops = [...poles]
    .sort((a, b) => Math.abs(a.s) - Math.abs(b.s))
    .slice(0, MANY)
    .map((pole) => new THREE.Vector3(0, pole.high + 0.12, 0).applyMatrix4(frameOf(pole)));
  let sitting = false;
  return (trip: number | null, night: number) => {
    const wanted = trip !== null && trip > FROM && trip < TO && night < DARK;
    if (wanted === sitting) return;
    sitting = wanted;
    if (sitting) flock.invite(tops);
    else flock.dismiss(tops[0]);
  };
}
