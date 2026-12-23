import * as THREE from 'three';
import type { Kit } from '../render/kit';

const color = { iron: '#333b46', dark: '#23282f', steel: '#8d959c', wood: '#5d4436' };
export const WHEEL = 0.4;

const disc = (k: Kit, r: number, deep: number, tone: string, p: [number, number, number], sides = 24) =>
  k.add(new THREE.CylinderGeometry(r, r, deep, sides), tone, { p, r: [Math.PI / 2, 0, 0], jitter: 0.02 });

/** One truck with two axles, its middle at `x`. Heights count from the top of the rail. */
export function buildTruck(k: Kit, x: number, gauge: number) {
  const wheelbase = 0.78;
  for (const side of [-1, 1]) {
    const z = side * (gauge + 0.2);
    for (const a of [-1, 1]) {
      const axle = x + a * wheelbase;
      disc(k, WHEEL, 0.1, color.iron, [axle, WHEEL, side * gauge]);
      disc(k, WHEEL + 0.05, 0.03, color.steel, [axle, WHEEL, side * (gauge - 0.055)]);
      disc(k, 0.12, 0.18, color.steel, [axle, WHEEL, side * (gauge + 0.05)], 14);
      // Axle box in its guides, with a coil spring on each side.
      k.box(0.24, 0.26, 0.14, [axle, WHEEL, z + side * 0.06], color.dark);
      k.box(0.14, 0.12, 0.05, [axle, WHEEL, z + side * 0.15], color.iron);
      for (const s of [-0.2, 0.2])
        for (let n = 0; n < 4; n++)
          k.add(new THREE.TorusGeometry(0.055, 0.016, 5, 10), color.steel, {
            p: [axle + s, WHEEL + 0.02 + n * 0.05, z + side * 0.04],
            r: [Math.PI / 2, 0, 0],
          });
    }
    // Side frame: a bar that dips between the axles, as if it were cast in one piece.
    const y = WHEEL + 0.24;
    k.box(2 * wheelbase + 0.5, 0.09, 0.1, [x, y, z], color.iron);
    k.rod([x - wheelbase + 0.16, y, z], [x - 0.24, WHEEL - 0.12, z], 0.045, color.iron);
    k.rod([x + wheelbase - 0.16, y, z], [x + 0.24, WHEEL - 0.12, z], 0.045, color.iron);
    k.box(0.56, 0.09, 0.12, [x, WHEEL - 0.13, z], color.iron);
    // Leaf spring in the middle.
    for (let n = 0; n < 4; n++)
      k.box(0.62 - n * 0.12, 0.028, 0.1, [x, WHEEL + n * 0.032, z + side * 0.05], color.steel);
  }
  k.box(0.4, 0.2, 2 * gauge, [x, WHEEL + 0.12, 0], color.dark);
}

/** Beams, tanks and boxes between the trucks. */
export function buildUnderframe(k: Kit, length: number, width: number, floor: number) {
  const z = width / 2 - 0.2;
  k.box(length - 0.5, 0.12, width - 0.3, [0, floor - 0.1, 0], color.dark);
  for (const side of [-1, 1]) {
    k.box(length - 0.7, 0.16, 0.08, [0, floor - 0.12, side * z], color.iron);
    // Truss rods that keep the floor from sagging.
    k.rod([-2.1, floor - 0.2, side * z], [-0.85, floor - 0.44, side * z], 0.022, color.steel);
    k.rod([-0.85, floor - 0.44, side * z], [0.85, floor - 0.44, side * z], 0.022, color.steel);
    k.rod([0.85, floor - 0.44, side * z], [2.1, floor - 0.2, side * z], 0.022, color.steel);
    for (const x of [-0.85, 0.85]) k.rod([x, floor - 0.18, side * z], [x, floor - 0.46, side * z], 0.03, color.iron);
  }
  k.box(1.0, 0.34, 0.5, [-0.35, floor - 0.32, z - 0.34], color.iron);
  k.box(0.7, 0.3, 0.46, [0.5, floor - 0.3, -z + 0.34], color.wood);
  const tank = (x: number, side: number) =>
    k.add(new THREE.CapsuleGeometry(0.15, 0.7, 5, 14), color.iron, {
      p: [x, floor - 0.33, side * (z - 0.3)],
      r: [0, 0, Math.PI / 2],
    });
  tank(0.75, 1);
  tank(-0.7, -1);
}

/** The slatted plough under the nose: it is what parts the water. */
export function buildPlough(k: Kit, x: number, width: number, top: number) {
  const half = width / 2 - 0.12;
  k.box(0.12, 0.1, 2 * half, [x - 0.06, top, 0], color.iron);
  for (const side of [-1, 1]) {
    const slats = 7;
    for (let n = 0; n <= slats; n++) {
      const u = n / slats;
      // Upper edge straight across, lower edge drawn out to a point.
      k.rod([x, top, side * half * u], [x + 0.42 * (1 - u) + 0.05, 0.1, side * half * u], 0.026, color.iron);
    }
    k.rod([x + 0.47, 0.1, 0], [x + 0.05, 0.1, side * half], 0.035, color.steel);
    k.rod([x + 0.27, 0.32, 0], [x + 0.03, 0.32, side * half], 0.022, color.iron);
  }
}
