import assert from 'node:assert/strict';
import { Town, N } from '../../src/core/town.ts';
import { planSupports } from '../../src/core/supports.ts';

function platform(w, h, f = 2) {
  const town = new Town();
  town.irregular = false;
  town.cells = town.cells.map(() => ({ t: 'water', rooms: [] }));
  for (let x = 0; x < w; x++) for (let z = 0; z < h; z++) town.build((z + 2) * N + x + 2, f, 0);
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
t.removeRoom(3 * N + 3, 2);
assert.equal(planSupports(t).length, 4);
t.build(3 * N + 3, 2, 0);
t.removeRoom(2 * N + 2, 2);
assert.equal(planSupports(t).length, 5);
const over = platform(1, 1);
over.build(2 * N + 2, 0, 1);
assert(planSupports(over).every((p) => p.base === 1));
over.build(2 * N + 2, 1, 1);
assert.equal(planSupports(over).length, 0);
const span = platform(2, 1);
for (const x of [1, 4]) for (const f of [0, 1, 2]) span.build(2 * N + x, f, 0);
assert.equal(planSupports(span).length, 0);
const old = new Town();
assert(
  old.load(
    '3.B8EABCAEACFFABAEABEAEACDDABICBBACBBHCAEACBBAEADEEEABAEAECCCCAEACBBABHCCDACBBHEABFAEADCCBACABACBBIGAFABBBBAEABBABAEACDDAEABEABIFAFAAAABABMFAFAAAABABIFAHAAAAAABCFAHAAAABBBAFAFAAAABABV',
  ),
);
for (const irregular of [false, true]) {
  old.irregular = irregular;
  const posts = planSupports(old);
  const prev = new Set();
  old.cells.forEach((cell, i) =>
    cell.rooms.forEach((r, f) => {
      if (f && r !== null && !old.has(i, f - 1)) for (const p of old.grid[i].vertices) prev.add([f, ...p].join());
    }),
  );
  console.log({ irregular, before: prev.size, after: posts.length });
  assert(posts.length < prev.size);
}
