import * as THREE from 'three';
import { hash } from '../core/grid';
import { waterline } from '../environment/sea';
import type { Kit, Vec3 } from '../render/kit';
import { Surface } from '../render/surfaces';
import { TRACK_REACH, spotAt } from './track';

const POLE_GAP = 19;
const POLE = { height: 6.6, aside: 2.9 };
/** Cross-arms: how far below the top, half their length, and where the insulators stand on them. */
export const ARMS = [
  { drop: 0.42, half: 0.82, pins: [-0.7, -0.32, 0.32, 0.7] },
  { drop: 1.02, half: 0.82, pins: [-0.7, -0.32, 0.32, 0.7] },
];
/** Height of an insulator above the middle of its arm, where the wire is tied. */
export const TIE = 0.21;
const color = {
  pole: '#6f594b',
  wet: '#3d3a38',
  arm: '#5d4a3e',
  iron: '#4b525a',
  china: '#f3efe4',
  shade: '#1f6a63',
};

function beside(s: number, aside: number, y: number): Vec3 {
  const { x, z, turn } = spotAt(s);
  return [x + Math.sin(turn) * aside, y, z + Math.cos(turn) * aside];
}
/** No two old poles stand quite alike. */
export const poles = Array.from({ length: Math.floor((2 * TRACK_REACH) / POLE_GAP) + 1 }, (_, n) => {
  const s = -TRACK_REACH + n * POLE_GAP;
  return {
    s,
    lean: (hash(n, 71) - 0.5) * 0.075,
    tip: (hash(n, 72) - 0.5) * 0.06,
    high: POLE.height + (hash(n, 73) - 0.5) * 0.5,
    lamp: n % 2 === 0,
  };
});
type Pole = (typeof poles)[number];
/** From the foot of a pole to the world: x along the line, y up, z away from the rails. */
export function frameOf({ s, lean, tip }: Pole) {
  const [x, y, z] = beside(s, POLE.aside, waterline);
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, spotAt(s).turn, tip, 'YXZ')),
    new THREE.Vector3(1, 1, 1),
  );
}

const lathe = (k: Kit, at: THREE.Matrix4, profile: [number, number][], tone: string, surface: Surface, sides: number) =>
  k.add(
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(r, y)),
      sides,
    ),
    tone,
    { matrix: at, surface, jitter: 0.03 },
  );

export function buildPole(k: Kit, pole: Pole) {
  const frame = frameOf(pole),
    { high } = pole;
  const move = (x: number, y: number, z: number) =>
    frame.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z));
  const point = (x: number, y: number, z: number): Vec3 => new THREE.Vector3(x, y, z).applyMatrix4(frame).toArray();
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, tone: string) =>
    k.add(new THREE.BoxGeometry(w, h, d), tone, { matrix: move(x, y, z), jitter: 0.08 });
  // The trunk tapers and is never quite even. The sea has darkened its foot.
  const trunk: [number, number][] = [];
  for (let n = 0; n <= 9; n++) {
    const u = n / 9;
    trunk.push([0.155 - 0.06 * u + 0.008 * Math.sin(n * 2.1 + pole.s), 0.55 + u * (high - 0.55)]);
  }
  lathe(k, frame, trunk, color.pole, Surface.Plain, 12);
  lathe(
    k,
    frame,
    [
      [0.17, -0.4],
      [0.165, 0.2],
      [0.157, 0.56],
    ],
    color.wet,
    Surface.Gloss,
    12,
  );
  // Tin cap against the rain.
  lathe(
    k,
    frame,
    [
      [0.125, high - 0.03],
      [0.125, high + 0.02],
      [0.001, high + 0.12],
    ],
    color.iron,
    Surface.Gloss,
    12,
  );
  for (const y of [0.62, 1.5, high - 0.18])
    lathe(
      k,
      frame,
      [
        [0.165 - 0.009 * y, y],
        [0.172 - 0.009 * y, y + 0.012],
        [0.165 - 0.009 * y, y + 0.07],
      ],
      color.iron,
      Surface.Gloss,
      12,
    );
  // Iron steps, left and right in turn.
  for (let n = 0; n < 7; n++) {
    const side = n % 2 ? 1 : -1,
      y = 2 + n * 0.42;
    k.rod(point(side * 0.08, y, 0), point(side * 0.3, y + 0.015, 0), 0.014, color.iron);
  }
  for (const { drop, half, pins } of ARMS) {
    const y = high - drop;
    box(0.11, 0.13, 2 * half, 0.13, y, 0, color.arm);
    for (const side of [-1, 1]) {
      box(0.12, 0.14, 0.03, 0.13, y, side * (half - 0.03), color.iron);
      // Flat iron braces down to the trunk.
      k.rod(point(0.19, y - 0.04, side * 0.5), point(0.15, y - 0.46, side * 0.03), 0.017, color.iron);
    }
    k.rod(point(-0.14, y, 0), point(0.21, y, 0), 0.022, color.iron);
    for (const z of pins) {
      k.rod(point(0.13, y + 0.05, z), point(0.13, y + 0.13, z), 0.013, color.iron);
      // Two porcelain skirts, one above the other.
      lathe(
        k,
        move(0.13, y + 0.1, z),
        [
          [0.03, 0],
          [0.066, 0.004],
          [0.058, 0.045],
          [0.034, 0.055],
          [0.052, 0.06],
          [0.046, 0.1],
          [0.026, 0.108],
          [0.034, 0.128],
          [0.024, 0.15],
          [0.001, 0.155],
        ],
        color.china,
        Surface.Gloss,
        10,
      );
    }
  }
  if (!pole.lamp) return;
  // An enamel lamp on a swan neck, looking down on the rails.
  const y = high - 1.95,
    neck: Vec3[] = [];
  for (let n = 0; n <= 8; n++) {
    const a = (n / 8) * Math.PI * 0.92;
    neck.push(point(0, y + 0.42 * Math.sin(a) + 0.02, -0.12 - 0.42 * (1 - Math.cos(a))));
  }
  for (let n = 1; n < neck.length; n++) k.rod(neck[n - 1], neck[n], 0.022, color.iron);
  const z = -0.12 - 0.42 * (1 - Math.cos(Math.PI * 0.92)),
    top = y + 0.06;
  lathe(
    k,
    move(0, top, z),
    [
      [0.04, 0.12],
      [0.07, 0.06],
      [0.1, 0.02],
      [0.27, -0.09],
      [0.275, -0.105],
    ],
    color.shade,
    Surface.Gloss,
    18,
  );
  lathe(
    k,
    move(0, top, z),
    [
      [0.262, -0.1],
      [0.1, 0.0],
      [0.02, 0.03],
    ],
    color.china,
    Surface.Lamp,
    18,
  );
  k.add(new THREE.SphereGeometry(0.075, 12, 9), '#ffd9a0', {
    matrix: move(0, top - 0.06, z),
    surface: Surface.Lamp,
    jitter: 0,
  });
}
