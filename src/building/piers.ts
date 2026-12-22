import * as THREE from 'three';
import { planSupports } from '../core/supports';
import { Kit, type Materials } from '../render/kit';
import { floorY } from './cells';
import { waterline } from '../environment/sea';
import type { Town } from '../core/town';

// World space keeps shafts circular even on skewed waterfront lots.
export function createPiers(scene: THREE.Scene, mats: Materials) {
  let group = new THREE.Group();
  return (town: Town) => {
    const k = new Kit(53);
    for (const {
      point: [x, z],
      floor,
      base,
      arms,
    } of planSupports(town)) {
      const top = floorY(floor) - 0.16,
        bottom = base < 0 ? waterline - 0.09 : floorY(base);
      const height = top - bottom;
      const r = Math.min(0.112, 0.073 + height * 0.0026);
      const steel = '#394e63',
        trim = '#718090';
      k.rod([x, bottom, z], [x, top, z], r, steel);
      k.rod([x, bottom, z], [x, bottom + 0.33, z], r * 1.48, steel);
      k.rod([x, bottom + 0.29, z], [x, bottom + 0.37, z], r * 1.65, trim);
      k.rod([x, top - 0.22, z], [x, top, z], r * 1.57, steel);
      const drop = Math.min(height * 0.39, 1.34);
      k.rod([x, top - drop - 0.065, z], [x, top - drop + 0.055, z], r * 1.34, trim);
      for (const [u, v] of arms) {
        const t = Math.min(0.44, (drop * 1.15) / Math.hypot(u - x, v - z));
        k.rod([x, top - drop, z], [x + (u - x) * t, top - 0.08, z + (v - z) * t], r * 0.66, steel);
      }
    }
    scene.remove(group);
    for (const mesh of group.children) if (mesh instanceof THREE.Mesh) mesh.geometry.dispose();
    group = k.build(mats);
    scene.add(group);
  };
}
