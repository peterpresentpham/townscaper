import * as THREE from 'three';
import type { Kit } from '../render/kit';
import { Surface } from '../render/surfaces';

const indoor = { surface: Surface.Indoor, jitter: 0.03 };
const color = {
  floor: '#7a4f34',
  ceiling: '#f2e6c8',
  bench: '#8e3b34',
  seam: '#5f231f',
  wood: '#a8683c',
  brass: '#d9a94e',
};

/** Floor, ceiling, two long benches, lamps and straps. */
export function buildCabin(k: Kit, long: number, width: number, floor: number, ceiling: number) {
  const side = width / 2 - 0.12,
    seat = floor + 0.4;
  k.box(long, 0.04, width - 0.2, [0, floor + 0.02, 0], color.floor, indoor);
  k.box(long, 0.04, width - 0.2, [0, ceiling, 0], color.ceiling, indoor);
  const bench = long - 3.1;
  for (const z of [-1, 1]) {
    k.box(bench, 0.12, 0.44, [0, seat - 0.05, z * (side - 0.22)], color.bench, indoor);
    k.box(bench, 0.4, 0.1, [0, seat + 0.18, z * (side - 0.05)], color.bench, indoor);
    k.box(bench, 0.3, 0.05, [0, floor + 0.17, z * (side - 0.4)], color.wood, indoor);
    // Seams of the cushions and a brass rail along the back.
    for (let x = -bench / 2; x <= bench / 2 + 0.01; x += bench / 9) {
      k.box(0.016, 0.42, 0.108, [x, seat + 0.18, z * (side - 0.05)], color.seam, indoor);
      k.box(0.016, 0.128, 0.448, [x, seat - 0.05, z * (side - 0.22)], color.seam, indoor);
    }
    k.rod([-bench / 2, seat + 0.4, z * (side - 0.09)], [bench / 2, seat + 0.4, z * (side - 0.09)], 0.018, color.brass, {
      ...indoor,
      jitter: 0,
    });
    k.rod([-bench / 2, ceiling - 0.2, z * 0.5], [bench / 2, ceiling - 0.2, z * 0.5], 0.014, color.brass, indoor);
    for (let x = -bench / 2 + 0.3; x < bench / 2; x += 0.42) {
      k.rod([x, ceiling - 0.2, z * 0.5], [x, ceiling - 0.38, z * 0.5], 0.008, color.ceiling, indoor);
      k.add(new THREE.TorusGeometry(0.045, 0.011, 5, 10), color.ceiling, {
        ...indoor,
        p: [x, ceiling - 0.42, z * 0.5],
      });
    }
    for (const x of [-bench / 2, bench / 2])
      k.rod([x, floor, z * (side - 0.42)], [x, ceiling, z * (side - 0.42)], 0.02, color.brass, indoor);
  }
  for (let x = -bench / 2 + 0.5; x <= bench / 2; x += (bench - 1) / 3) {
    k.add(new THREE.SphereGeometry(0.1, 12, 8), '#ffe2ad', {
      surface: Surface.Lamp,
      jitter: 0,
      p: [x, ceiling - 0.13, 0],
    });
    k.add(new THREE.CylinderGeometry(0.05, 0.09, 0.06, 12), color.brass, { ...indoor, p: [x, ceiling - 0.04, 0] });
  }
}
