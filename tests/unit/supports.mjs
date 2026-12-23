import assert from 'node:assert/strict';
import { Town } from '../../src/core/town.ts';
import { cellAt } from '../../src/core/grid.ts';
import { planSupports } from '../../src/core/supports.ts';

function platform(w, h, f = 2) {
  const town = new Town();
  town.irregular = false;
  for (let x = 0; x < w; x++) for (let z = 0; z < h; z++) town.build(cellAt(x + 2, z + 2), f, 0);
  return town;
}
for (const [w, h, count] of [
  [1, 1, 4],
  [3, 1, 4],
  [2, 2, 4],
  [4, 3, 4],
  [6, 6, 4],
  [9, 2, 6],
]) {
  const posts = planSupports(platform(w, h));
  assert.equal(posts.length, count);
  assert(posts.every((p) => p.base === -1));
  assert.equal(new Set(posts.map((p) => p.point)).size, count);
}
const t = platform(3, 3);
t.removeRoom(cellAt(3, 3), 2);
assert.equal(planSupports(t).length, 4);
t.build(cellAt(3, 3), 2, 0);
t.removeRoom(cellAt(2, 2), 2);
assert.equal(planSupports(t).length, 5);
const over = platform(1, 1);
over.build(cellAt(2, 2), 0, 1);
assert(planSupports(over).every((p) => p.base === 1));
over.build(cellAt(2, 2), 1, 1);
assert.equal(planSupports(over).length, 0);
const span = platform(2, 1);
for (const x of [1, 4]) for (const f of [0, 1, 2]) span.build(cellAt(x, 2), f, 0);
assert.equal(planSupports(span).length, 0);
// Neighbouring posts are tied together on the floors in between, unless a house is in the way.
const tied = (town) => planSupports(town).flatMap((p) => p.ties);
const high = platform(1, 1, 5);
assert.equal(tied(high).length, 4);
assert(tied(high).every((t) => t.floors.join() === '1,2,3,4'));
high.build(cellAt(3, 2), 0, 1);
high.build(cellAt(3, 2), 1, 1);
assert(tied(high).some((t) => t.floors.join() === '3,4') && tied(high).some((t) => t.floors.length === 4));
// A crowded town on both grids: shared corners keep the posts far below four a room.
const busy = new Town();
for (let x = -6; x < 6; x++)
  for (let z = -6; z < 6; z++) if ((x * 5 + z * 3) % 4) busy.build(cellAt(x, z), 1 + ((x + z) & 1), 0);
for (const irregular of [false, true]) {
  busy.irregular = irregular;
  const posts = planSupports(busy);
  const corners = new Set();
  busy.cells.forEach((cell, i) =>
    cell.rooms.forEach((r, f) => {
      if (f && r !== null && !busy.has(i, f - 1)) for (const p of busy.grid[i].vertices) corners.add([f, ...p].join());
    }),
  );
  console.log({ irregular, corners: corners.size, posts: posts.length });
  assert(posts.length > 0 && posts.length < corners.size);
}
