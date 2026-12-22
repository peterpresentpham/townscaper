import * as THREE from 'three';
import type { PerchPlace } from '../render/kit';
import type { Skyline } from './skyline';

const V = THREE.Vector3;
/** The last stretch starts this far from the perch. */
const GATE = 5.5;
const SAMPLES = 20;

/** Somewhere to come down: a roof, a post, or a patch of open water. */
export interface Perch {
  cell: number;
  spot: THREE.Vector3;
  /** Way to look once settled. Without it any direction will do. */
  facing?: number;
  /** For the label in birdwatching mode. */
  place: PerchPlace;
}

/** Picks the side to come in from: open, and not too far round for the bird. */
export function chooseGate(from: THREE.Vector3, spot: THREE.Vector3, skyline: Skyline) {
  let best = Infinity,
    yaw = 0;
  const gate = new V();
  for (let n = 0; n < 16; n++) {
    const way = (n * Math.PI) / 8;
    const x = spot.x - GATE * Math.sin(way),
      z = spot.z - GATE * Math.cos(way);
    const wall = skyline.ahead(x, z, way, GATE - 1.7);
    const cost = 2.4 * Math.max(0, wall - spot.y - 0.4) + 0.5 * Math.hypot(x - from.x, z - from.z);
    if (cost >= best) continue;
    best = cost;
    yaw = way;
    gate.set(x, Math.max(spot.y + 1.5, wall + 0.9), z);
  }
  return { gate, yaw };
}

/** A smooth curve from where the bird is, with its own speed and heading, down to the perch. */
export function glidePath(
  start: THREE.Vector3,
  velocity: THREE.Vector3,
  perch: THREE.Vector3,
  yaw: number,
  skyline: Skyline,
) {
  // The bird moves while the path is in use, so keep copies.
  const from = start.clone(),
    spot = perch.clone();
  const length = from.distanceTo(spot),
    speed = Math.max(2.6, velocity.length());
  const leave = velocity.clone().setLength(0.95 * length),
    arrive = new V(Math.sin(yaw), -0.12, Math.cos(yaw)).multiplyScalar(0.7 * length);
  const wall = skyline.ahead(from.x, from.z, Math.atan2(spot.x - from.x, spot.z - from.z), Math.max(0, length - 1.8));
  // Rise over a roof in between.
  const lift = Math.min(2.5, Math.max(0, wall + 0.5 - (0.6 * from.y + 0.4 * spot.y)));
  const at = (u: number, out: THREE.Vector3) => {
    const a = u * u,
      b = a * u;
    out
      .copy(from)
      .multiplyScalar(2 * b - 3 * a + 1)
      .addScaledVector(leave, b - 2 * a + u)
      .addScaledVector(spot, 3 * a - 2 * b)
      .addScaledVector(arrive, b - a);
    out.y += lift * 4 * u * (1 - u);
    return out;
  };
  const p = new V(),
    last = from.clone(),
    travelled = [0];
  for (let n = 1; n <= SAMPLES; n++) {
    at(n / SAMPLES, p);
    travelled.push(travelled[n - 1] + p.distanceTo(last));
    last.copy(p);
  }
  const total = travelled[SAMPLES],
    end = 0.75;
  const seconds = (2 * total) / (speed + end);
  return {
    seconds,
    /** Slows evenly from the flying speed to almost nothing. */
    at(time: number, out: THREE.Vector3) {
      const t = Math.min(1, time / seconds);
      const s = seconds * (speed * t + ((end - speed) * t * t) / 2);
      let n = 1;
      while (n < SAMPLES && travelled[n] < s) n++;
      const part = (s - travelled[n - 1]) / Math.max(1e-5, travelled[n] - travelled[n - 1]);
      return at(Math.min(1, (n - 1 + part) / SAMPLES), out);
    },
  };
}
export type GlidePath = ReturnType<typeof glidePath>;
