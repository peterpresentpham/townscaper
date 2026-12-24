// Interface at five screen sizes: nothing off screen, targets large enough, Esc closes one layer at a time,
// and a round through the modes leaves the town and the camera as they were.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const url = process.env.BENCH_URL || 'http://localhost:3002/';
const SIZES = [
  [360, 800, true],
  [390, 844, true],
  [844, 390, true],
  [1366, 768, false],
  [1920, 1080, false],
];
/** Smallest side of a target for a finger. */
const FINGER = 44;

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const [width, height, touch] of SIZES) {
      const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
      const p = await context.newPage(),
        name = `${width}x${height}`,
        errors = [];
      p.on('pageerror', (e) => errors.push(e.message));
      await p.goto(url + '?sample&profile&hour=10&weather=clear');
      await p.waitForFunction(() => window.pho?.bench);
      const state = () => p.evaluate(() => pho.bench.state());
      const outside = () =>
        p.evaluate(() =>
          [...document.querySelectorAll('button, .bar')]
            .filter((b) => b.offsetParent && !b.closest('#options'))
            .filter((b) => {
              const r = b.getBoundingClientRect();
              return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight;
            })
            .map((b) => b.id),
        );
      const hidden = (id) => p.evaluate((id) => document.getElementById(id).hidden, id);

      assert.deepEqual(await outside(), [], name + ': off screen');
      await p.click('#more');
      if (touch) {
        const small = await p.evaluate(
          (least) =>
            [...document.querySelectorAll('button')]
              .filter((b) => b.offsetParent)
              .map((b) => [b.id || b.className, b.getBoundingClientRect()])
              .filter(([, r]) => Math.round(r.width) < least || Math.round(r.height) < least)
              .map(([id]) => id),
          FINGER,
        );
        assert.deepEqual(small, [], name + ': too small for a finger');
      }
      await p.keyboard.press('Escape');
      assert(await hidden('options'), name + ': Esc closes the menu');

      await p.evaluate(() => pho.train(-10));
      await p.waitForFunction(() => !document.getElementById('train').hidden);
      assert.deepEqual(await outside(), [], name + ': off screen with a train');

      // Three layers: walking, then no interface, then a photo. Esc takes them off one by one.
      const before = await state();
      await p.keyboard.press('f');
      await p.keyboard.press('h');
      await p.keyboard.press('p');
      await p.waitForFunction(() => !document.getElementById('keepsake').hidden);
      const layers = () => p.evaluate(() => [document.getElementById('keepsake').hidden, document.body.className]);
      await p.keyboard.press('Escape');
      assert.deepEqual(await layers(), [true, 'exploring photo'], name);
      await p.keyboard.press('Escape');
      assert.deepEqual(await layers(), [true, 'exploring'], name);
      await p.keyboard.press('Escape');
      assert.deepEqual(await layers(), [true, ''], name);
      const after = await state();
      assert.equal(after.code, before.code);
      for (const what of ['eye', 'target'])
        after[what].forEach((v, k) => assert(Math.abs(v - before[what][k]) < 0.05, name + ': ' + what + ' moved'));

      // Without a mouse: choose a place, build, take down, undo both.
      for (const key of ['ArrowRight', 'ArrowRight', 'ArrowUp', 'Enter']) await p.keyboard.press(key);
      assert.notEqual((await state()).code, before.code, name + ': Enter builds');
      await p.keyboard.press('Delete');
      await p.keyboard.press('Control+z');
      await p.keyboard.press('Control+z');
      assert.equal((await state()).code, before.code, name + ': undo');
      assert.deepEqual(errors, [], name);
      await context.close();
    }
    console.log('ui: ok');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
