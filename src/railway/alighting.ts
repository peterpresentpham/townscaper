import * as THREE from 'three';
import type { Surroundings } from '../render/surfaces';
import type { Guest, Pair } from './crowd';
import type { Figure } from './figures';
import { ghostPaint } from './ghost';
import { presence } from './passing';
import { HIPS, shadows } from './passengers';
import { onPlatform, PLATFORM } from './station';
import { CAR, DOOR, Y } from './style';
import { DOORS } from './timetable';
import { buildUmbrella } from './umbrella';
import type { Materials } from '../render/kit';

interface Walk {
  who: Figure;
  size: number;
  tone: number;
  /** Seconds, from the middle of the stop, at which they step out of the door. */
  leaves: number;
  /** Corners of their way on the platform. The first lies inside the train. */
  way: [x: number, z: number][];
  /** Which way they look at the end, in radians. 0 is away from the train. */
  looks: number;
}
const INSIDE = CAR.width / 2 - 0.5,
  /** When the doors stand wide open. Nobody sets off before. */
  OPEN = DOORS.opens + DOORS.takes;
/** Units a second, how far one full stride carries, and how long starting and stopping take. */
const PACE = 0.82,
  STRIDE = 1.05,
  EASE = 0.5;
/** Two get off, by different doors. They wait on the platform and watch the train go. */
const WALKS: Walk[] = [
  {
    who: 'leaver',
    size: 1,
    tone: 0,
    leaves: OPEN,
    way: [
      [-DOOR.x, INSIDE],
      [-DOOR.x, 2.05],
      [-1.3, 2.35],
    ],
    looks: 2.7,
  },
  {
    who: 'visitor',
    size: 0.94,
    tone: 1,
    leaves: OPEN + 0.9,
    way: [
      [DOOR.x, INSIDE],
      [DOOR.x, 2.0],
      [0.9, 2.5],
    ],
    looks: -2.85,
  },
];
/** Colours of their umbrellas. Rain heavier than this opens them. */
const UMBRELLAS = ['#8f2f2c', '#22566b'],
  RAIN = 0.12;
/** Where the handle is, seen from the hips: beside and in front of the chest. */
const HAND = new THREE.Vector3(0.17, 0.42, 0.2);
/** Somebody has been waiting on the bench in the shelter all along. */
const WAITING: Guest = {
  who: 'elder',
  at: onPlatform(-6.75, PLATFORM.top + 0.44, 2.72),
  turn: Math.PI,
  size: 0.97,
  mirrored: false,
  tone: 3,
  phase: 1.3,
};
/** The groups of figures needed here, in the order `board` takes them. */
export const ALIGHTING: Guest[][] = [
  ...WALKS.map(({ who, size, tone }, n) => [
    { who, at: [0, 0, 0], turn: 0, size, mirrored: false, tone, phase: n * 2 } satisfies Guest,
  ]),
  [WAITING],
];

/** Where somebody is `t` seconds after the middle of the stop: place, direction and stride. */
export function walkAt({ leaves, way, looks }: Walk, t: number) {
  const legs = way.slice(1).map(([x, z], n) => ({ from: way[n], x: x - way[n][0], z: z - way[n][1] })),
    lengths = legs.map(({ x, z }) => Math.hypot(x, z)),
    whole = lengths.reduce((a, b) => a + b),
    lasts = whole / PACE + EASE,
    u = THREE.MathUtils.clamp(t - leaves, 0, lasts);
  // Starts and stops gently: the speed rises and falls evenly.
  const gone =
    PACE *
    (u < EASE ? (u * u) / (2 * EASE) : u > lasts - EASE ? lasts - EASE - (lasts - u) ** 2 / (2 * EASE) : u - EASE / 2);
  const speed = Math.min(1, u / EASE, (lasts - u) / EASE);
  let left = Math.min(gone, whole),
    n = 0;
  while (n < legs.length - 1 && left > lengths[n]) left -= lengths[n++];
  const { from, x, z } = legs[n],
    part = left / lengths[n],
    heading = (i: number) => Math.atan2(legs[i].x, legs[i].z);
  // Turns the corner while walking, and round to the train at the end.
  const near = (a: number, b: number, s: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * s;
  let turn = heading(n);
  if (n > 0) turn = near(heading(n - 1), turn, THREE.MathUtils.smoothstep(left, 0, 0.5));
  turn = near(turn, looks, THREE.MathUtils.smoothstep(t - leaves, lasts - 0.3, lasts + 0.9));
  return { x: from[0] + x * part, z: from[1] + z * part, turn, stride: (gone / STRIDE) * 2 * Math.PI, speed, gone };
}

/** The travellers on the platform. */
export function createAlighting(scene: THREE.Scene, around: Surroundings, mats: Materials) {
  const paints = ALIGHTING.map(() => ghostPaint(around, mats.solid, true)),
    people: THREE.Object3D[] = [];
  const umbrellas = UMBRELLAS.map((tone) => buildUmbrella(mats, tone));
  for (const umbrella of umbrellas) {
    umbrella.visible = false;
    scene.add(umbrella);
  }
  return {
    /** Takes the figures once they have been modelled. */
    board(pairs: Pair[]) {
      pairs.forEach((pair, n) => {
        const person = shadows(pair, paints[n]);
        person.visible = false;
        people.push(person);
        scene.add(person);
      });
    },
    mirror(on: boolean) {
      for (const paint of paints) paint.mirror(on);
    },
    /** `rain` runs from 0 to 1. */
    update(trip: number | null, seconds: number, rain: number) {
      for (const umbrella of umbrellas) umbrella.visible = false;
      // They come and go together with the station they stand on.
      const there = trip === null ? 0 : presence(0);
      people.forEach((person, n) => {
        const paint = paints[n],
          walk = WALKS[n];
        person.visible = there > 0;
        if (trip === null || !there) return;
        paint.seconds.value = seconds;
        paint.there.value = there;
        if (!walk) return;
        const { x, z, turn, stride, speed, gone } = walkAt(walk, trip);
        person.visible = gone > 0;
        // Out of the shadows of the carriage, one step up or down to the platform.
        const out = THREE.MathUtils.smoothstep(z, INSIDE, PLATFORM.near + 0.2);
        paint.there.value = Math.min(there, out);
        const floor = Y.floor + (PLATFORM.top - Y.floor) * out;
        person.position.set(...onPlatform(x, floor + HIPS * walk.size, z));
        person.rotation.y = turn;
        paint.gait.value.set(stride, speed);
        // Opened on the way out of the door.
        const open = THREE.MathUtils.smoothstep(out, 0.35, 1) * THREE.MathUtils.smoothstep(rain, RAIN / 2, RAIN * 2);
        const umbrella = umbrellas[n];
        umbrella.visible = open > 0.01;
        umbrella.position.copy(HAND).multiplyScalar(walk.size).applyEuler(person.rotation).add(person.position);
        umbrella.rotation.set(0.05 * Math.sin(stride), turn, -0.07 + 0.03 * Math.sin(seconds * 1.3 + n), 'YXZ');
        umbrella.scale.set(0.12 + 0.88 * open, 1, 0.12 + 0.88 * open);
      });
    },
  };
}
