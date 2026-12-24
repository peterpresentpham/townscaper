import * as THREE from 'three';
import type { Clock } from '../render/kit';
import { C } from './pieces';

/** Length and thickness of the hour hand and of the minute hand. */
const HANDS = [
  { long: 0.24, thick: 0.043, turns: 1 / 12 },
  { long: 0.37, thick: 0.034, turns: 1 },
];
/** The hands are set anew after this much time, in hours: the long one has then turned by a quarter of a degree. */
const STEP = 1 / 1440;

/** The hands of all tower clocks, in one draw call. They show the hour of the game. */
export function createClocks(scene: THREE.Scene) {
  // Reaches from the middle of the clock upwards, one unit long and thick.
  const shape = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0),
    material = new THREE.MeshLambertMaterial({ color: C.iron });
  let mesh: THREE.InstancedMesh | undefined,
    clocks: { clock: Clock; house: THREE.Object3D }[] = [],
    shown = NaN,
    moved = false;
  const at = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    way = new THREE.Euler(0, 0, 0, 'YXZ'),
    size = new THREE.Vector3();
  return {
    /** `house` is what the clock belongs to: its hands jump along when it does. */
    layout(all: { clock: Clock; house: THREE.Object3D }[]) {
      clocks = all;
      shown = NaN;
      const wanted = clocks.length * HANDS.length;
      if (!mesh || mesh.instanceMatrix.count < wanted) {
        if (mesh) {
          scene.remove(mesh);
          mesh.dispose();
        }
        mesh = undefined;
        if (!wanted) return;
        mesh = new THREE.InstancedMesh(shape, material, 2 * wanted);
        mesh.frustumCulled = false;
        scene.add(mesh);
      }
      mesh.count = wanted;
      mesh.visible = wanted > 0;
    },
    /** `moving` while a house still jumps. */
    update(hour: number, moving = false) {
      // Once more after the jump, when the house has come to rest.
      const again = moving || moved;
      moved = moving;
      if (!mesh || !clocks.length || (!again && Math.abs(hour - shown) < STEP)) return;
      shown = hour;
      let n = 0;
      for (const { clock, house } of clocks) {
        house.updateMatrix();
        for (const { long, thick, turns } of HANDS) {
          turn.setFromEuler(way.set(0, clock.facing, -2 * Math.PI * ((hour * turns) % 1)));
          at.compose(clock.spot, turn, size.set(thick, long, thick)).premultiply(house.matrix);
          mesh.setMatrixAt(n++, at);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
