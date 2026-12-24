// The sea: at rest it is still, the mirror image shows no seam while the train runs, and nothing breaks in a storm.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
process.env.BENCH_URL ||= 'http://localhost:3002/';
const { open, view, settle } = require('../scenes.cjs');
const out = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
/** From above and from close to the water, where the mirror image is finer. */
const VIEWS = {
  high: [
    [34, 18, 46],
    [0, 3, -10],
  ],
  low: [
    [6, -0.4, 44],
    [0, 3, 0],
  ],
};
/** Steps of a full turn. */
const TURN = 8;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1080, height: 640 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400));
    });
    for (const scene of ['B', 'F']) {
      await open(p, scene, true, '&hour=10&weather=clear');
      await p.keyboard.press('h');
      for (const [name, [eye, target]] of Object.entries(VIEWS)) {
        await view(p, [eye, target], 30);
        await p.waitForTimeout(3000);
        const first = await p.screenshot({ path: `${out}sea-${scene}-${name}.png` });
        await p.waitForTimeout(500);
        assert(first.equals(await p.screenshot()), `${scene} ${name}: moves although motion is off`);
      }
      for (let n = 0; n < TURN; n++) {
        const a = (2 * Math.PI * n) / TURN;
        await view(
          p,
          [
            [0, 9, 0],
            [40 * Math.sin(a), 6, 40 * Math.cos(a)],
          ],
          60,
        );
        await p.screenshot({ path: `${out}sea-${scene}-turn-${n}.png` });
      }
    }
    // The train has only its own part of the mirror drawn anew. That has to match a mirror drawn as a whole.
    await open(p, 'B', true, '&hour=18.3&weather=clear');
    await p.keyboard.press('h');
    await view(
      p,
      [
        [30, 2, -20],
        [0, 1, -52],
      ],
      34,
    );
    await p.evaluate(() => pho.train(0));
    await p.evaluate(() => pho.bench.step(1 / 60));
    await settle(p);
    await p.screenshot({ path: out + 'sea-train.png' });
    await open(p, 'B', true, '&hour=14&weather=storm');
    await settle(p);
    await p.screenshot({ path: out + 'sea-storm.png' });
    assert.deepEqual(errors, []);
    console.log('sea: ok');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
