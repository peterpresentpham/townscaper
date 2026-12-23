import * as THREE from 'three';
import type { Kit, Vec3 } from '../render/kit';
import { RAIL_TOP } from './line';
import { CAR, Y } from './style';

const SHADES = ['#10131f', '#141220', '#0e1620', '#17131c'];
/** Lighter touches, such as a hat band or a collar. They only show from close by. */
const TOUCH = '#2b3044';
const SEAT = Y.floor + 0.41;
const UP = new THREE.Vector3(0, 1, 0);
type Guest = 'hat' | 'scarf' | 'cap' | 'child';

/** One silent traveller: the shadow of a person, without a face. Looks along +z from the hips up. */
function traveller(k: Kit, at: Vec3, turn: number, who: Guest, standing: boolean) {
  const tone = k.pick(SHADES),
    size = who === 'child' ? 0.72 : 0.95 + 0.1 * k.r(),
    nod = 0.02 + 0.05 * k.r(),
    plain = { jitter: 0 };
  const scaled = (p: Vec3): Vec3 => [p[0] * size, p[1] * size, p[2] * size];
  const ball = (p: Vec3, s: Vec3, shade = tone) =>
    k.add(new THREE.SphereGeometry(1, 18, 12), shade, { ...plain, p: scaled(p), s: scaled(s) });
  const turned = (profile: [number, number][], p: Vec3, flat = 1, shade = tone) =>
    k.add(
      new THREE.LatheGeometry(
        profile.map(([r, y]) => new THREE.Vector2(r * size, y * size)),
        20,
      ),
      shade,
      { ...plain, p: scaled(p), s: [1, 1, flat] },
    );
  const limb = (from: Vec3, to: Vec3, radius: number) => {
    const a = new THREE.Vector3(...from),
      way = new THREE.Vector3(...to).sub(a),
      long = way.length();
    const { x, y, z } = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(UP, way.clone().normalize()),
    );
    k.add(new THREE.CapsuleGeometry(radius * size, long * size, 5, 12), tone, {
      ...plain,
      p: scaled(a.addScaledVector(way, 0.5).toArray()),
      r: [x, y, z],
    });
  };
  k.at(at, turn, () => {
    // A heavy coat with round shoulders, and a neck.
    turned(
      [
        [0.001, -0.02],
        [0.185, 0],
        [0.18, 0.16],
        [0.178, 0.3],
        [0.192, 0.4],
        [0.176, 0.48],
        [0.115, 0.535],
        [0.06, 0.565],
        [0.05, 0.64],
      ],
      [0, 0, 0],
      0.66,
    );
    ball([0, 0.725, nod], [0.088, 0.115, 0.1]);
    turned(
      [
        [0.092, 0],
        [0.066, 0.055],
      ],
      [0, 0.545, 0.008],
      0.85,
      TOUCH,
    );
    if (standing) {
      // The coat falls to the knees. One hand holds a strap, the other a suitcase.
      turned(
        [
          [0.24, -0.5],
          [0.2, -0.2],
          [0.18, 0.05],
        ],
        [0, 0, 0],
        0.7,
      );
      for (const side of [-1, 1]) limb([side * 0.08, -0.45, 0], [side * 0.08, -0.82, 0.01], 0.05);
      limb([0.19, 0.42, 0], [0.27, 0.68, 0.06], 0.045);
      limb([0.27, 0.68, 0.06], [0.24, 0.96, 0.08], 0.036);
      limb([-0.2, 0.42, 0], [-0.25, -0.1, 0.03], 0.045);
      k.box(0.12 * size, 0.3 * size, 0.42 * size, scaled([-0.27, -0.36, 0.03]), TOUCH, plain);
    } else {
      for (const side of [-1, 1]) {
        limb([side * 0.09, 0.06, 0.02], [side * 0.1, 0.07, 0.36], 0.075);
        limb([side * 0.1, 0.03, 0.38], [side * 0.1, -0.31, 0.36], 0.05);
        ball([side * 0.1, -0.37, 0.41], [0.045, 0.035, 0.1]);
        limb([side * 0.19, 0.42, 0], [side * 0.225, 0.19, 0.05], 0.05);
        limb([side * 0.225, 0.19, 0.05], [side * 0.05, 0.16, 0.25], 0.04);
      }
      if (who === 'scarf') ball([0, 0.2, 0.27], [0.15, 0.1, 0.08], TOUCH);
    }
    const top = 0.775;
    if (who === 'hat') {
      turned(
        [
          [0.001, 0.012],
          [0.18, 0],
          [0.185, 0.008],
          [0.1, 0.022],
        ],
        [0, top, nod],
      );
      turned(
        [
          [0.108, 0.01],
          [0.106, 0.045],
        ],
        [0, top, nod],
        1,
        TOUCH,
      );
      turned(
        [
          [0.106, 0.04],
          [0.098, 0.1],
          [0.07, 0.125],
          [0.001, 0.112],
        ],
        [0, top, nod],
      );
    } else if (who === 'scarf') {
      ball([0, 0.745, nod - 0.025], [0.112, 0.125, 0.112]);
      ball([0, 0.7, nod - 0.135], [0.055, 0.055, 0.05]);
    } else {
      ball([0, top + 0.02, nod - 0.01], [0.112, 0.065, 0.118]);
      ball([0, top + 0.005, nod + 0.09], [0.08, 0.012, 0.075], who === 'cap' ? tone : TOUCH);
    }
  });
}

/** The travellers of one carriage. They stand apart from it, because one can see through them. */
export function buildPassengers(k: Kit) {
  const bench = CAR.length - 4.1,
    side = CAR.width / 2 - 0.38;
  k.at([0, RAIL_TOP, 0], 0, () => {
    for (const z of [-1, 1])
      for (let x = -bench / 2 + 0.35; x < bench / 2 - 0.2; x += 0.62) {
        if (k.r() > 0.46) continue;
        const chance = k.r(),
          who: Guest = chance < 0.5 ? 'hat' : chance < 0.76 ? 'scarf' : chance < 0.9 ? 'cap' : 'child';
        traveller(k, [x + 0.1 * k.r(), SEAT, z * side], z > 0 ? Math.PI : 0, who, false);
      }
    // Someone waits near a door.
    const end = k.r() < 0.5 ? -1 : 1;
    traveller(k, [end * (bench / 2 + 0.35), Y.floor + 0.88, -0.2], 0.5 * end, 'hat', true);
  });
}
