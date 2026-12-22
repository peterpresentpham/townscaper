import * as THREE from 'three';
import type { BirdStatus } from '../ui/words';
import type { GlidePath, Perch } from './landing';
import { newPose, type Pose } from './gull';

/** What a gull is busy with. `gate` is the way to the start of a landing, `final` the landing itself. */
export type Mode = 'cruise' | 'soar' | 'skim' | 'gate' | 'final' | 'perched' | 'afloat';

export interface Bird {
  look: number;
  size: number;
  pos: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Euler;
  mode: Mode;
  /** Seconds left before it looks for something else to do. */
  timer: number;
  /** Seconds of hard flapping left after taking off. */
  burst: number;
  perch?: Perch;
  gate: THREE.Vector3;
  approach: number;
  path?: GlidePath;
  clock: number;
  goal: THREE.Vector3;
  speed: number;
  climb: number;
  turning: number;
  /** Wing beat: where it is, how strong, and the time until it changes between flapping and gliding. */
  phase: number;
  power: number;
  beating: boolean;
  rhythm: number;
  /** Where it looks, and for how long. */
  gaze: { yaw: number; pitch: number; time: number };
  asleep: number;
  pose: Pose;
  status: BirdStatus;
}

/** Which kind each of them is, as an index into `LOOKS`. */
const KINDS = [0, 1, 2, 0, 3, 0, 1, 2, 0, 3, 0, 2, 0, 1, 3, 0];
export const FLOCK_SIZE = KINDS.length;

export const newBird = (i: number, sizes: number[]): Bird => ({
  look: KINDS[i],
  size: sizes[KINDS[i]] * (0.96 + 0.025 * (i % 4)),
  pos: new THREE.Vector3(),
  velocity: new THREE.Vector3(),
  rotation: new THREE.Euler(0, 0, 0, 'YXZ'),
  mode: 'cruise',
  timer: 6 + 2.7 * i,
  burst: 0,
  gate: new THREE.Vector3(),
  approach: 0,
  clock: 0,
  goal: new THREE.Vector3(),
  speed: 4,
  climb: 0,
  turning: 0,
  phase: 1.78 * i,
  power: 0,
  beating: i % 2 === 0,
  rhythm: 1 + 0.4 * i,
  gaze: { yaw: 0, pitch: 0, time: 0 },
  asleep: 0,
  pose: newPose(),
  status: 'gliding',
});
export const resting = (b: Bird) => b.mode === 'perched' || b.mode === 'afloat';
