import assert from 'node:assert/strict';
import { WALL_COLORS, WATER } from '../../src/core/cell.ts';
import { MAP_SIZE, MAX_FLOORS } from '../../src/core/config.ts';
import { CELLS, cellAt, cellX, cellZ, hash } from '../../src/core/grid.ts';
import { Town } from '../../src/core/town.ts';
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

// The tallest building, and the edge of the map.
for (let f = 0; f < MAX_FLOORS; f++) assert.equal(town.build(0, f, 1), null);
assert.match(town.build(0, MAX_FLOORS, 1), /độ cao tối đa/);
assert.match(town.build(-1, 0, 1), /mép bản đồ/);
for (let i = 0; i < CELLS; i++) assert.equal(cellAt(cellX(i), cellZ(i)), i);
assert.equal(cellAt(MAP_SIZE / 2, 0), -1);

// Codes hold any town, on both grids, and stay short when little is built.
for (let round = 0; round < 40; round++) {
  const wild = new Town();
  wild.irregular = round % 2 === 0;
  const size = 1 + Math.floor((hash(round, 1) * MAP_SIZE) / 2);
  wild.cells = wild.cells.map((c, i) => {
    if (cellX(i) < -size || cellX(i) >= size || cellZ(i) < -size || cellZ(i) >= size || hash(i, round) < 0.3)
      return WATER;
    const rooms = Array.from({ length: Math.floor(hash(i, round, 2) * (MAX_FLOORS + 1)) }, (_, f) =>
      hash(i, f, round) < 0.2 ? null : Math.floor(hash(i, f, round, 5) * WALL_COLORS),
    );
    while (rooms.length && rooms.at(-1) === null) rooms.pop();
    return { t: ['land', 'water', 'road', 'bridge'][Math.floor(hash(i, round, 3) * 4)], rooms };
  });
  const code = wild.encode(),
    copy = new Town();
  assert(copy.load(code));
  assert.deepEqual(copy.cells, wild.cells);
  assert.equal(copy.irregular, wild.irregular);
  // Damaged codes are refused or read as some other town, but never break the game.
  for (let n = 0; n < 40; n++) {
    const at = Math.floor(hash(round, n, 8) * code.length);
    const broken = new Town();
    if (broken.load(code.slice(0, at) + '!' + code.slice(at + 1))) assert.fail('read a code with a bad character');
    broken.load(code.slice(0, at));
    assert.equal(broken.cells.length, CELLS);
  }
}
// One house (width 1) of 15 floors opens, one of 16 does not.
const tower = (floors) => '6.gAgAABE' + 'ABCDEFGHIJKLMNOPQ'[floors] + 'B'.repeat(floors) + 'A';
assert(new Town().load(tower(15)) && !new Town().load(tower(16)));
// Clearing leaves open sea, and undo brings the first town back.
const first = new Town();
first.starter();
const before = first.encode();
assert(!first.isEmpty);
first.clear();
assert(first.isEmpty && first.canUndo);
assert(first.undo());
assert.equal(first.encode(), before);
const empty = new Town();
assert.equal(empty.encode().length, 2);
assert(empty.load(empty.encode()));
assert(!empty.load('4.B_B_') && !empty.load(''));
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
