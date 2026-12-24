const assert = require('node:assert/strict');
const { chromium } = require('playwright');
process.env.BENCH_URL ||= 'http://localhost:3002/';
const { patch, open, front, view, settle } = require('../scenes.cjs');
const out = process.env.ARTIFACTS || 'artifacts/facades';
/** Distance at which fine parts stay when they are shown already, but are not yet fetched. */
const BETWEEN = 20;
/** Milliseconds until the light that walls pass on to each other has come in. It is worked out by a worker. */
const LIGHT = 2500;
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400));
    });
    const shot = (name) => p.screenshot({ path: out + '/' + name + '.png' });
    for (const grid of [true, false]) {
      const suffix = grid ? 'v4' : 'v3';
      const t = await open(p, 'A', grid, process.argv.includes('--shallow') ? '&facade=shallow' : '');
      for (const angle of [0, 45, 75]) {
        await view(p, front(t, patch(117), angle));
        await shot('A-' + suffix + '-' + angle);
        const hit = await p.evaluate(() => pho.hit(640, 360));
        assert.deepEqual([hit?.x, hit?.z, hit?.f], [-2, 1, 1]);
      }
      {
        await view(p, front(t, patch(117), 27, 5.8, 0, -0.6, 1.18));
        await shot('door-' + suffix);
        const key = await p.evaluate(() => pho.bench.state().code);
        const detail = () => p.evaluate(() => pho.bench.detail());
        const at = async (distance) => {
          await view(p, front(t, patch(117), 0, distance));
          return detail();
        };
        await at(35);
        const before = await detail();
        assert.equal(before.cached, 1);
        for (let i = 0; i < 10; i++) {
          assert.deepEqual((await at(8)).active, [patch(117)]);
          assert.deepEqual((await at(BETWEEN)).active, [patch(117)]);
          assert.deepEqual((await at(35)).active, []);
          assert.deepEqual((await at(BETWEEN)).active, []);
        }
        const after = await detail();
        assert.equal(after.transitions - before.transitions, 20);
        assert.equal(after.built, before.built);
        assert.equal(await p.evaluate(() => pho.bench.state().code), key);
        await view(p, front(t, patch(117), 0));
        await p.waitForTimeout(LIGHT);
        const original = await p.screenshot({ path: out + '/before-undo-' + suffix + '.png' });
        await p.evaluate((i) => pho.bench.edit('add', i), patch(117));
        await settle(p);
        await p.evaluate((i) => pho.bench.edit('undo', i), patch(117));
        await settle(p);
        assert.equal(await p.evaluate(() => pho.bench.state().code), key);
        await p.waitForTimeout(LIGHT);
        const restored = await p.screenshot({ path: out + '/after-undo-' + suffix + '.png' });
        assert(original.equals(restored), 'Undo changed the paused view');
        await open(p, 'A', grid, '&night');
        await view(p, front(t, patch(117), 25, 7, 0, 0, 1.5));
        await shot('night-' + suffix);
      }
      await open(p, 'B', grid);
      await shot('B-' + suffix);
    }
    {
      const t = await open(p, 'flowers');
      await view(p, front(t, patch(118), 20, 4));
      await shot('planter');
      const deck = await open(p, 'C');
      await view(p, front(deck, patch(103), 10, 11, -4, 0, 5));
      await shot('below-deck');
    }
    assert.deepEqual(errors, []);
    console.log('Both grids and floor picking passed');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
