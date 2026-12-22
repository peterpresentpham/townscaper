const { Town } = require('../src/core/town.ts');
const { S, cellAt, hash } = require('../src/core/grid.ts');
// The scenes number the cells of a 14 x 14 patch in the middle of the map, row by row.
const patch = (n) => cellAt((n % 14) - 7, Math.floor(n / 14) - 7);
const base = process.env.BENCH_URL || 'http://127.0.0.1:4173/';
function scene(key, irregular = true) {
  const t = new Town();
  t.cells = t.cells.map(() => ({ t: 'water', rooms: [] }));
  t.irregular = irregular;
  function tower(n, floors, tone) {
    for (let f = 0; f < floors; f++) t.build(patch(n), f, tone);
  }
  switch (key) {
    case 'A':
      tower(117, 2, 1);
      break;
    case 'flowers':
      tower(118, 2, 2);
      break;
    case 'tree':
      t.setBase(
        t.cells.findIndex((_, i) => i > patch(80) && hash(i, 18) < 0.3),
        'road',
      );
      break;
    case 'B':
      for (const [i, floors] of [
        [89, 1],
        [90, 3],
        [91, 3],
        [92, 5],
        [103, 2],
        [106, 3],
        [117, 1],
        [118, 2],
        [119, 1],
        [120, 1],
      ])
        tower(i, floors, i % 5);
      for (const i of [104, 105]) t.setBase(patch(i), 'road');
      break;
    case 'empty':
      break;
    case 'towers':
      for (const args of [
        [90, 6, 0],
        [92, 5, 1],
        [105, 2, 3],
        [104, 3, 4],
      ])
        tower(...args);
      for (const i of [89, 91, 103, 106, 117, 118, 119, 120]) t.setBase(patch(i), 'road');
      break;
    case 'C':
      for (let z = 6; z < 8; z++) for (let x = 5; x < 9; x++) t.build(cellAt(x - 7, z - 7), 2, x < 7 ? 0 : 3);
      t.build(patch(90), 3, 0);
      break;
    case 'F':
      for (let z = 2; z < 12; z++)
        for (let x = 2; x < 12; x++) {
          const n = z * 14 + x,
            i = patch(n);
          if (z % 4 && x % 3) tower(n, 1 + Math.floor(hash(n, 53) * 5), n % 8);
          else {
            t.setBase(i, 'road');
            if (!(z % 4) && x % 3 === 0) t.setBase(i, 'water');
          }
        }
      break;
    case 'D':
    case 'E':
      t.starter();
      break;
    default:
      throw Error(key);
  }
  t.irregular = irregular;
  return t;
}
// Camera relative to the actual warped front, not the world Z axis.
function front(t, i, angle, distance = 4.4, rise = 0, local = 0, y = 3.6) {
  const warp = t.warpOf(i),
    [x, z] = warp(local, S / 2),
    [a, b] = warp(local + 0.2, S / 2);
  const theta = (angle * Math.PI) / 180 - Math.atan2(b - z, a - x);
  return [
    [x + distance * Math.sin(theta), y + rise, z + distance * Math.cos(theta)],
    [x, y, z],
  ];
}
const settle = (p, frames = 3) =>
  p.evaluate(async (n) => {
    while (n--) await new Promise(requestAnimationFrame);
  }, frames);
let serial = 0;
async function open(p, key, irregular = true, flags = '') {
  const t = scene(key, irregular);
  await p.goto(base + '?sample=' + key + '&profile&run=' + ++serial + flags + '#' + t.encode());
  await p.waitForFunction(() => window.pho?.bench, null, { timeout: 10000 });
  await p.keyboard.press('h');
  await settle(p);
  return t;
}
async function view(p, pose) {
  await p.evaluate((args) => pho.bench.view(...args), pose);
  await settle(p);
}
module.exports = { patch, scene, front, settle, open, view };
