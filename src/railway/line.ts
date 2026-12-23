import * as THREE from 'three';
import { hash } from '../core/grid';
import { waterline } from '../environment/sea';
import { Kit, type Vec3 } from '../render/kit';
import { ARMS, TIE, buildPole, frameOf, poles } from './pole';
import { alongAt } from './track';

/** Top of the rails: a little under water, so the train seems to run on the sea itself. */
export const RAIL_TOP = waterline - 0.2;
const WIRE = '#28323d';

/** The telegraph poles on the far side of the rails. */
export function buildPoles() {
  const k = new Kit(312);
  for (const pole of poles) buildPole(k, pole);
  return k;
}
/** Kept apart from the poles: wires are so thin that their mirror image would fall apart into dots. */
export function buildWires() {
  const k = new Kit(313),
    steps = 12;
  poles.slice(1).forEach((pole, n) => {
    const [from, to] = [poles[n], pole].map((p) => ({ frame: frameOf(p), high: p.high }));
    ARMS.forEach(({ drop, pins }, row) =>
      pins.forEach((z, i) => {
        const [a, b] = [from, to].map(({ frame, high }) =>
            new THREE.Vector3(0.13, high - drop + TIE, z).applyMatrix4(frame),
          ),
          sag = 0.62 + 0.16 * hash(n, row * 4 + i, 74);
        const hang = (u: number): Vec3 => {
          const p = a.clone().lerp(b, u);
          return [p.x, p.y - 4 * sag * u * (1 - u), p.z];
        };
        for (let m = 0; m < steps; m++) k.rod(hang(m / steps), hang((m + 1) / steps), 0.0125, WIRE);
      }),
    );
  });
  return k;
}
/** Tells every corner how far along the line it is. None of the surfaces used here needs that number itself. */
export function markAlong(group: THREE.Group) {
  for (const mesh of group.children as THREE.Mesh[]) {
    const { position, pattern } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) pattern.setX(i, alongAt(position.getX(i), position.getZ(i)));
  }
}
