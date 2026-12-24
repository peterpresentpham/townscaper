import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import * as THREE from 'three';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
after(() => vite.close());
const { createMeteors } = await vite.ssrLoadModule('/src/environment/meteors.ts');

/** Plays some minutes of the night and gives every shooting star that was seen, and the most at once. */
function play(shower, minutes, seed, half = 0.36) {
  let a = seed;
  const chance = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const scene = new THREE.Scene(),
    meteors = createMeteors(scene, { uniforms: {} }, {}, chance),
    { from, turn, own, burns } = scene.children[0].geometry.attributes,
    seen = [];
  let most = 0;
  for (let t = 0; t < minutes * 60; t += 1 / 30) {
    const before = Array.from({ length: own.count }, (_, n) => (own.getW(n) ? from.getW(n) : Infinity));
    meteors.update(1 / 30, 1, shower, 0.7, half, new THREE.Vector2(1600, 900));
    let count = 0;
    for (let n = 0; n < own.count; n++) {
      if (!own.getW(n)) continue;
      count++;
      if (from.getW(n) < before[n])
        seen.push({
          ...ends(
            new THREE.Vector3().fromBufferAttribute(from, n),
            new THREE.Vector3().fromBufferAttribute(turn, n),
            turn.getW(n),
          ),
          lasts: burns.getX(n),
        });
    }
    most = Math.max(most, count);
  }
  return { seen, most, slots: own.count };
}
const ends = (from, axis, angle) => ({ from, axis, to: from.clone().applyAxisAngle(axis, angle) });
const long = ({ from, to }) => from.angleTo(to);

test('a shower is dense, and always has room for the next', () => {
  const { seen, most, slots } = play(1, 2, 77);
  assert.ok(seen.length > 120 * 22 && seen.length < 120 * 48, `${seen.length} in two minutes`);
  assert.ok(most < slots, 'every place is taken');
});
test('they are small, as in films of the whole sky, and stay above the sea', () => {
  const { seen } = play(1, 2, 5);
  for (const m of seen) {
    assert.ok(long(m) < 0.151, `${long(m)} radians long`);
    assert.ok(m.from.y > 0 && m.to.y > 0, 'under the horizon');
    assert.ok(m.lasts > 0.2 && m.lasts < 0.8, `lasts ${m.lasts}`);
  }
  const middle = seen.map(long).sort((a, b) => a - b)[seen.length >> 1];
  assert.ok(middle > 0.015 && middle < 0.06, `half are longer than ${middle}`);
});
test('all of a shower come from one point', () => {
  const { seen } = play(1, 1, 5);
  const plane = ({ from, to }) => from.clone().cross(to).normalize(),
    ways = seen.filter((m) => long(m) > 0.02).map(plane),
    radiant = ways[0]
      .clone()
      .cross(ways.reduce((a, b) => (Math.abs(b.dot(ways[0])) < Math.abs(a.dot(ways[0])) ? b : a)))
      .normalize();
  for (const way of ways) assert.ok(Math.abs(way.dot(radiant)) < 2e-3);
});
test('a narrow screen shows fewer, and other nights one now and then', () => {
  assert.ok(play(1, 1, 9, 0.12).seen.length < play(1, 1, 9).seen.length * 0.6);
  const { seen } = play(0, 10, 9);
  assert.ok(seen.length > 20 && seen.length < 70, `${seen.length} in ten minutes`);
});
test('each shower has one colour of its own, never the same twice running', () => {
  let a = 3;
  const chance = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const scene = new THREE.Scene(),
    meteors = createMeteors(scene, { uniforms: {} }, {}, chance),
    { own } = scene.children[0].geometry.attributes,
    size = new THREE.Vector2(1600, 900);
  let before = '';
  for (let shower = 0; shower < 8; shower++) {
    const colours = new Set();
    for (let t = 0; t < 12; t += 1 / 30) {
      meteors.update(1 / 30, 1, 1, 0.7, 0.36, size);
      for (let n = 0; n < own.count; n++)
        if (own.getW(n)) colours.add([own.getX(n), own.getY(n), own.getZ(n)].map((c) => c.toFixed(3)).join());
    }
    assert.equal(colours.size, 3, 'three shades of one colour');
    const now = [...colours].sort().join(' ');
    assert.notEqual(now, before);
    before = now;
    // By day none light up, and the last ones go out.
    for (let t = 0; t < 8; t += 1 / 30) meteors.update(1 / 30, 0, 0, 0.7, 0.36, size);
  }
});
