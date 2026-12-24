import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { weld } from '../../src/render/weld.ts';

const loose = (g) => g.toNonIndexed().attributes.position.array.slice();

test('a box of one colour keeps eight corners and all its triangles', () => {
  const position = loose(new THREE.BoxGeometry(1, 2, 3)),
    box = weld({ position, color: new Float32Array(position.length).fill(0.5) });
  assert.equal(box.attributes.position.count, 8);
  assert.deepEqual([...loose(box)], [...position]);
});

test('corners that differ in anything stay apart', () => {
  const position = loose(new THREE.BoxGeometry(1, 1, 1)),
    // Every triangle has a colour of its own.
    color = position.map((_, i) => Math.floor(i / 9)),
    box = weld({ position, color });
  assert.equal(box.attributes.position.count, 36);
  assert.deepEqual([...box.toNonIndexed().attributes.color.array], [...color]);
});

test('many corners get an index with room for them', () => {
  const position = new Float32Array(3 * 70002).map((_, i) => i);
  assert.ok(weld({ position }).index.array instanceof Uint32Array);
});
