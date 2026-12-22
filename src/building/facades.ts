import * as THREE from 'three';
import type { FaceLayout } from './facadeLayout';
import type { Kit } from '../render/kit';
import { C, balcony } from './pieces';
import { S } from '../core/grid';

function planter(k: Kit, x: number, y: number, z: number, tone: number) {
  k.box(0.84, 0.16, 0.22, [x, y, z], '#a74f38');
  k.box(0.89, 0.052, 0.26, [x, y + 0.08, z], '#df8e60');
  k.box(0.81, 0.02, 0.195, [x, y + 0.108, z], '#593f32');
  k.plant('flowers', [x, y + 0.107, z], tone % 3);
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
    if (hasBalcony) planter(k, accent.x, accent.y + 0.09, 0.46, tone);
    else {
      // The back lip hangs on the sill. Two brackets carry the outer edge.
      const y = accent.y - 0.122;
      planter(k, accent.x, y, 0.258, tone + f);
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

export function terrace(k: Kit, tone: number) {
  k.box(S + 0.08, 0.17, S + 0.08, [0, 0.07, 0], C.cream);
  k.box(S - 0.12, 0.06, S - 0.12, [0, 0.17, 0], '#ca9070');
  for (let d = 0; d < 4; d++)
    k.at([0, 0, 0], (d * Math.PI) / 2, () => {
      k.box(S, 0.11, 0.11, [0, 0.69, 1.54], C.cream);
      for (let n = -3; n <= 3; n++) k.box(0.064, 0.52, 0.064, [n * 0.5, 0.43, 1.54], C.iron);
    });
  for (const x of [-1.05, 1.05]) {
    k.add(new THREE.CylinderGeometry(0.28, 0.2, 0.43, 24), '#bc6245', { p: [x, 0.4, -0.99] });
    k.rod([x, 0.58, -0.99], [x, 1.2, -0.99], 0.045, C.wood);
    k.plant('topiary', [x, 1.18, -0.99]);
    planter(k, x, 0.32, 1.22, tone);
  }
  k.add(new THREE.CylinderGeometry(0.54, 0.54, 0.08, 12), C.cream, { p: [0, 0.71, 0] });
  k.rod([0, 0.2, 0], [0, 1.6, 0], 0.045, C.iron);
  for (let n = 0; n < 10; n++)
    k.add(new THREE.ConeGeometry(0.93, 0.43, 3, 1, true, (n * Math.PI) / 5, Math.PI / 5), n % 2 ? '#ef8156' : C.cream, {
      p: [0, 1.65, 0],
    });
}

export function clockTower(k: Kit, color: string) {
  k.box(S + 0.12, 0.16, S + 0.12, [0, 0.07, 0], C.cream);
  k.box(2.34, 1.5, 2.34, [0, 0.84, 0], color);
  for (let d = 0; d < 4; d++)
    k.at([0, 0, 0], (d * Math.PI) / 2, () => {
      for (const [radius, z, c] of [
        [0.57, 1.19, C.iron],
        [0.48, 1.24, C.cream],
      ] as const)
        k.add(new THREE.CylinderGeometry(radius, radius, 0.08, 20), c, { p: [0, 0.87, z], r: [Math.PI / 2, 0, 0] });
      k.rod([0, 0.87, 1.3], [0.27, 1.12, 1.3], 0.034, C.iron);
      k.rod([0, 0.87, 1.3], [-0.16, 1.05, 1.3], 0.043, C.iron);
    });
  k.box(2.65, 0.14, 2.65, [0, 1.6, 0], C.cream);
  k.add(new THREE.ConeGeometry(1.94, 1.76, 4), '#347b80', { p: [0, 2.52, 0], r: [0, Math.PI / 4, 0] });
  k.add(new THREE.SphereGeometry(0.14, 8, 6), '#ffb843', { p: [0, 3.45, 0] });
}
