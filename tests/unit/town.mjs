import assert from 'node:assert/strict';
import { Town, WALL_COLORS } from '../../src/core/town.ts';
const town = new Town();
town.starter();
const initial = town.encode();
for (let i = 0; i < 100; i++) {
  const color = i % WALL_COLORS;
  assert.equal(town.build(0, 0, color), null);
  town.commit();
  const copy = new Town();
  assert(copy.load(town.encode()));
  assert.equal(copy.cells[0].rooms[0], color);
  assert(town.undo());
  assert.equal(town.encode(), initial);
  assert(town.redo());
  assert.equal(town.removeRoom(0, 0), null);
  assert.equal(town.setBase(0, 'erase'), null);
  town.commit();
  assert.equal(town.encode(), initial);
}
assert.notEqual(town.build(0, 0, WALL_COLORS), null);
console.log('100 build, reload, undo, redo and erase cycles passed');
for (const irregular of [true, false]) {
  town.irregular = irregular;
  let min = 1,
    max = 0;
  for (const [i, c] of town.grid.entries()) {
    const points = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, z]) => c.warp(x * 1.6, z * 1.6));
    for (let a = 0; a < 4; a++) {
      const [x, z] = points[a],
        [u, v] = points[(a + 1) % 4],
        [w, r] = points[(a + 3) % 4];
      const sine = ((u - x) * (r - z) - (v - z) * (w - x)) / (Math.hypot(u - x, v - z) * Math.hypot(w - x, r - z));
      min = Math.min(min, sine);
      max = Math.max(max, Math.hypot(u - x, v - z));
      assert(sine > 0, 'non-convex ' + i);
      const j = c.neighbors[a];
      if (j >= 0) assert(town.grid[j].neighbors.includes(i));
    }
    const route = town.path(0, i);
    assert.equal(route.at(-1) ?? 0, i);
  }
  console.log({ irregular, min, max });
}
