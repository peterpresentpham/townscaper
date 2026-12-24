// Light at three times of day: lit windows keep their glazing bars, and a tower that is gone leaves no shade behind.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
process.env.BENCH_URL ||= 'http://localhost:3002/';
const { patch, open, front, view, settle } = require('../scenes.cjs');
const out = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
const HOURS = { day: 10, dusk: 17.9, night: 21 };

/** Steps of 255 that no eye can tell apart. */
const UNSEEN = 2;
/** The largest difference between two pictures. Runs in the page. */
async function farthest(shots) {
  const [a, b] = await Promise.all(
    shots.map(async (shot) => {
      const picture = await createImageBitmap(await (await fetch('data:image/png;base64,' + shot)).blob()),
        to = new OffscreenCanvas(picture.width, picture.height).getContext('2d');
      to.drawImage(picture, 0, 0);
      return to.getImageData(0, 0, picture.width, picture.height).data;
    }),
  );
  return a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1080, height: 640 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400));
    });
    for (const [name, hour] of Object.entries(HOURS)) {
      const t = await open(p, 'B', true, `&hour=${hour}&weather=clear`);
      await view(p, front(t, patch(118), 20, 9, 2, 0, 1.6), 34);
      // The light that walls pass on to each other comes from a worker.
      await p.waitForTimeout(2500);
      const before = await p.screenshot({ path: `${out}light-${name}.png` });
      const burnt = await p.evaluate(() => {
        const from = document.querySelector('canvas'),
          to = document.createElement('canvas').getContext('2d');
        [to.canvas.width, to.canvas.height] = [from.width, from.height];
        return new Promise((done) =>
          requestAnimationFrame(() => {
            to.drawImage(from, 0, 0);
            const { data } = to.getImageData(0, 0, from.width, from.height);
            let white = 0;
            for (let i = 0; i < data.length; i += 4)
              if (data[i] > 253 && data[i + 1] > 253 && data[i + 2] > 253) white++;
            done(white / (data.length / 4));
          }),
        );
      });
      assert(burnt < 0.02, `${name}: ${(100 * burnt).toFixed(1)}% of the picture is burnt out`);
      await p.evaluate((i) => pho.bench.edit('add', i), patch(104));
      await settle(p);
      await p.waitForTimeout(800);
      await p.evaluate((i) => pho.bench.edit('undo', i), patch(104));
      await p.waitForTimeout(2500);
      const after = await p.screenshot({ path: `${out}light-${name}-undone.png` });
      const off = await p.evaluate(
        farthest,
        [before, after].map((shot) => shot.toString('base64')),
      );
      assert(off <= UNSEEN, `${name}: the tower left something behind, ${off} of 255`);
    }
    assert.deepEqual(errors, []);
    console.log('lighting: ok');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
