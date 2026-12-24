import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
after(() => vite.close());
const { skyView, townSide } = await vite.ssrLoadModule('/src/ui/skyView.ts');

/** Houses on a square of `wide` cells, each `tall` high. */
const town = (wide, tall) =>
  Array.from({ length: wide * wide }, (_, n) => {
    const x = 2.5 * ((n % wide) - (wide - 1) / 2),
      z = 2.5 * (Math.floor(n / wide) - (wide - 1) / 2);
    return new THREE.Box3(new THREE.Vector3(x - 1.25, 0, z - 1.25), new THREE.Vector3(x + 1.25, tall, z + 1.25));
  });
const holds = ({ x, z }, distance) => Math.max(Math.abs(x), Math.abs(z)) <= 35 + 0.25 * distance;

test('no house stands in the middle of the picture, whatever the town, the screen and the way to look', () => {
  for (const [wide, tall] of [
    [1, 3],
    [6, 8],
    [14, 30],
    [24, 20],
  ])
    // prettier-ignore
    for (const aspect of [0.5, 1.7, 2.4])
      for (let bearing = 0; bearing < 6.2; bearing += 0.7)
        for (const side of [-1, 0, 1]) {
          const houses = town(wide, tall),
            camera = new THREE.PerspectiveCamera(23, aspect),
            name = `${wide} wide, aspect ${aspect}, bearing ${bearing.toFixed(1)}, side ${side}`;
          const { eye, target } = skyView(camera, houses, 'galaxy', bearing, side, holds);
          camera.position.copy(eye);
          camera.lookAt(target);
          camera.updateMatrixWorld();
          assert.ok(holds(target, eye.distanceTo(target)), `${name}: the view would drift`);
          for (const box of houses) {
            assert.ok(box.distanceToPoint(eye) > 1, `${name}: stands in a house`);
            for (const x of [box.min.x, box.max.x])
              for (const z of [box.min.z, box.max.z]) {
                const p = new THREE.Vector3(x, 0, z).applyMatrix4(camera.matrixWorldInverse);
                if (p.z > -0.5) continue;
                assert.ok(Math.abs(p.applyMatrix4(camera.projectionMatrix).x) > 0.3, `${name}: a house in the way`);
              }
          }
        }
});
test('the rainbow leans away from the town', () => {
  const sun = new THREE.Vector3(1, 0.3, 0).normalize();
  assert.equal(townSide('rainbow', Math.PI + 0.5, sun), 1);
  assert.equal(townSide('rainbow', Math.PI - 0.5, sun), -1);
  assert.equal(townSide('galaxy', 1, sun), 0);
});
