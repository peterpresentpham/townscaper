import * as THREE from 'three';
import type { FaceLayout } from './facadeLayout';
import type { Kit } from '../render/kit';
import { C, balcony } from './pieces';
import { S } from '../core/grid';

export function planter(k: Kit, x: number, y: number, z: number, kind?: number) {
  k.box(0.84, 0.16, 0.22, [x, y, z], '#a74f38');
  k.box(0.89, 0.052, 0.26, [x, y + 0.08, z], '#df8e60');
  k.box(0.81, 0.02, 0.195, [x, y + 0.108, z], '#593f32');
  k.plant('flowers', [x, y + 0.107, z], kind);
}
function shade(k: Kit, x: number, tone: number) {
  const accent = ['#bb4742', '#237c7e', '#315981'][tone % 3];
  for (let j = -3; j <= 3; j++) {
    const color = j % 2 === 0 ? accent : C.cream;
    k.box(0.17, 0.048, 0.61, [x + j * 0.17, 1.64, 0.27], color, { r: [0.36, 0, 0] });
    k.box(0.17, 0.12, 0.05, [x + j * 0.17, 1.48, 0.55], color);
  }
}

export function upperFace(k: Kit, face: FaceLayout, f: number, tone: number) {
  const { accent, balcony: hasBalcony } = face;
  if (hasBalcony) k.at([(face.from + face.to) / 2, 0.26, 0], 0, () => balcony(k, face.balconyWidth));
  if (face.planter) {
    if (hasBalcony) planter(k, accent.x, accent.y + 0.09, 0.46);
    else {
      // The back lip hangs on the sill. Two brackets carry the outer edge.
      const y = accent.y - 0.122;
      planter(k, accent.x, y, 0.258);
      for (const sign of [-1, 1]) {
        const x = accent.x + sign * 0.257;
        k.box(0.042, 0.038, 0.33, [x, y - 0.092, 0.163], C.iron);
        k.rod([x, y - 0.32, 0], [x, y - 0.097, 0.292], 0.016, C.iron);
      }
    }
  }
  if (face.awning) shade(k, accent.x, tone);
  if (f % 3 === 0) k.box(face.to - face.from, 0.09, 0.115, [(face.from + face.to) / 2, 0.065, 0], C.cream);
}

/** A clay pot with something growing in it. */
export function potted(k: Kit, x: number, y: number, z: number, kind?: number) {
  k.add(new THREE.CylinderGeometry(0.25, 0.18, 0.4, 20), '#bc6245', { p: [x, y + 0.2, z] });
  k.add(new THREE.CylinderGeometry(0.28, 0.27, 0.08, 20), '#d07a55', { p: [x, y + 0.38, z] });
  k.add(new THREE.CylinderGeometry(0.235, 0.235, 0.02, 16), '#593f32', { p: [x, y + 0.415, z] });
  k.stands([x, y, z], 0.3);
  k.plant('pot', [x, y + 0.42, z], kind);
}

/** Railing round a flat roof. */
export function railing(k: Kit) {
  for (let d = 0; d < 4; d++)
    k.at([0, 0, 0], (d * Math.PI) / 2, () => {
      k.box(S, 0.11, 0.11, [0, 0.69, 1.54], C.cream);
      for (let n = -3; n <= 3; n++) k.box(0.064, 0.52, 0.064, [n * 0.5, 0.43, 1.54], C.iron);
    });
  k.perch([0.78, 0.745, 1.54]);
}

export function terrace(k: Kit) {
  k.box(S + 0.08, 0.17, S + 0.08, [0, 0.07, 0], C.cream);
  k.box(S - 0.12, 0.06, S - 0.12, [0, 0.17, 0], '#ca9070');
  railing(k);
  k.nook([0.62, 0.2, 0.42], 'lie');
  for (const x of [-1.05, 1.05]) {
    potted(k, x, 0.185, -0.99);
    planter(k, x, 0.32, 1.22);
  }
  k.add(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 12), C.cream, { p: [0, 0.71, 0] });
  k.rod([0, 0.2, 0], [0, 1.6, 0], 0.045, C.iron);
  for (let n = 0; n < 10; n++)
    k.add(new THREE.ConeGeometry(0.93, 0.43, 3, 1, true, (n * Math.PI) / 5, Math.PI / 5), n % 2 ? '#ef8156' : C.cream, {
      p: [0, 1.65, 0],
    });
}
