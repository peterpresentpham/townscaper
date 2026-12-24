import assert from 'node:assert/strict';
import test from 'node:test';
import { createField, SKY } from '../../src/render/bounce/field.ts';
import { PER_BLOCK, relight } from '../../src/render/bounce/relight.ts';
import { BLOCK, SPLAT, splat } from '../../src/render/bounce/voxels.ts';

const LIGHT = { direction: [-0.6, 0.77, 0.22], sun: [3, 2.6, 2], up: [0.9, 1.2, 1.5], down: [0.9, 0.8, 1.1] };
/** A closed box, given by its middle on the ground and its size, all in units of the world. */
function box(x, z, w, h, d, color = [0.7, 0.6, 0.5], bottom = 0) {
  const position = [],
    index = [];
  for (let axis = 0; axis < 3; axis++)
    for (const side of [0, 1]) {
      const at = position.length / 3,
        corners = [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ].map(([a, b]) => {
          const c = [0, 0, 0];
          c[axis] = side;
          c[(axis + 1) % 3] = a;
          c[(axis + 2) % 3] = b;
          return [x + (c[0] - 0.5) * w, bottom + c[1] * h, z + (c[2] - 0.5) * d];
        });
      position.push(...corners.flat());
      index.push(...(side ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((n) => at + n));
    }
  return {
    position: new Float32Array(position),
    color: new Float32Array(position.map((_, i) => color[i % 3])),
    index: new Uint16Array(index),
  };
}
const blockAt = ({ size: [X, Y], min }, x, y, z) => {
  const [a, b, c] = [x, y, z].map((n, k) => Math.floor((n - min[k]) / BLOCK));
  return a + X * (b + Y * c);
};
/** What falls on a wall that faces along one axis. */
const falls = (light, at, axis, way) =>
  [0, 1, 2].map((k) => light[PER_BLOCK * at + k] + 2 * way * light[PER_BLOCK * at + 3 + 3 * axis + k]);

test('a splat keeps the area of the mesh', () => {
  const s = splat(box(0.3, 0.1, 4, 3, 2));
  let area = 0;
  for (let i = 0; i < s.length; i += SPLAT) area += s[i + 3];
  assert.ok(Math.abs(area - 2 * (12 + 8 + 6)) < 0.01, String(area));
});

test('far from any wall the light is that of the open sky', () => {
  const field = createField([splat(box(0, 0, 4, 3, 4))]),
    light = relight(field, LIGHT),
    corner = field.kind.length - 1;
  falls(light, corner, 1, 1).forEach((n, k) => assert.ok(Math.abs(n - LIGHT.up[k]) < 1e-5));
  falls(light, corner, 1, -1).forEach((n, k) => assert.ok(Math.abs(n - LIGHT.down[k]) < 1e-5));
});

test('the inside of a house is closed, and a sunny red wall reddens the street', () => {
  const street = [
      box(0, 0, 16, 1, 16),
      box(4, 0, 3.2, 8, 12, [0.9, 0.05, 0.05], 1),
      box(-4, 0, 3.2, 8, 12, undefined, 1),
    ],
    field = createField(street.map(splat));
  assert.equal(field.kind[blockAt(field, 4, 5, 0)], 2);
  const [r, , b] = falls(relight(field, LIGHT), blockAt(field, 0, 4, 0), 0, 1),
    plain = createField([street[0], box(4, 0, 3.2, 8, 12, [0.4, 0.4, 0.4], 1), street[2]].map(splat)),
    [grey, , blue] = falls(relight(plain, LIGHT), blockAt(plain, 0, 4, 0), 0, 1);
  assert.ok(r / b > (1.2 * grey) / blue, `${r / b} against ${grey / blue}`);
});

test('after a change, reused rays give the same as new ones', () => {
  const houses = [];
  for (let x = -20; x <= 20; x += 6.4)
    for (let z = -20; z <= 20; z += 6.4) houses.push(box(x, z, 3.2, 4 + ((x * z) % 5), 3.2));
  const before = createField(houses.map(splat));
  houses[24] = box(-0.8, -0.8, 3.2, 6, 3.2);
  const again = createField(houses.map(splat), before),
    fresh = createField(houses.map(splat));
  assert.deepEqual(again.hits, fresh.hits);
  assert.ok(fresh.hits.includes(SKY));
});
