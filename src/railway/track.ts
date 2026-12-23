import * as THREE from 'three';
import { MAP_SIZE } from '../core/config.ts';
import { S } from '../core/grid.ts';

/** Open water between the edge of the map and the rails. */
const CLEARANCE = 14;
/** The line runs along the back of the map as seen in the first view. */
export const TRACK_Z = -((MAP_SIZE * S) / 2 + CLEARANCE);
/** Where the train stops. */
export const STATION_X = -3;
/** Half the distance between the rails, and from one sleeper to the next. */
export const GAUGE = 0.62,
  SLEEPER_GAP = 0.95;
/** Straight track before and behind the station, and how gently it then bends out to sea. */
export const COMING = { straight: 52, radius: 190 },
  GOING = { straight: 46, radius: 330 };
/** Where the track ends, far out in the haze. */
export const TRACK_REACH = 280;

export interface Spot {
  x: number;
  z: number;
  /** Turn about the vertical that points +x along the way the train goes. */
  turn: number;
}
/** The place `s` units past the station. The train comes from the right and leaves to the left. */
export function spotAt(s: number): Spot {
  const { straight, radius } = s < 0 ? COMING : GOING,
    side = Math.sign(s),
    along = Math.min(Math.abs(s), straight),
    bend = (Math.abs(s) - along) / radius;
  return {
    x: STATION_X - side * (along + radius * Math.sin(bend)),
    z: TRACK_Z - radius * (1 - Math.cos(bend)),
    turn: Math.PI - side * bend,
  };
}
/** Puts something on the rails that touches them at two points, `apart` from each other. */
export function placeOn(object: THREE.Object3D, s: number, apart: number) {
  const a = spotAt(s - apart / 2),
    b = spotAt(s + apart / 2);
  object.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  object.rotation.y = Math.atan2(a.z - b.z, b.x - a.x);
}
/** The way along the line of a place on or near it: `spotAt` in reverse. */
export function alongAt(x: number, z: number) {
  const right = x - STATION_X - COMING.straight,
    left = STATION_X - GOING.straight - x;
  if (right <= 0 && left <= 0) return STATION_X - x;
  const { straight, radius } = right > 0 ? COMING : GOING,
    far = straight + radius * Math.atan2(Math.max(right, left), z - TRACK_Z + radius);
  return right > 0 ? -far : far;
}
