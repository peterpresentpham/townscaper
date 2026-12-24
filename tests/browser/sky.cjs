const output = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1080, height: 640 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.goto('http://localhost:3002/?sample');
    await p.waitForFunction(() => window.pho);
    const url = p.url();
    await p.keyboard.press('h');
    await p.mouse.move(540, 510);
    await p.mouse.down();
    await p.mouse.move(540, 210, { steps: 12 });
    await p.mouse.up();
    await p.mouse.move(0, 0);
    await p.waitForTimeout(600);
    assert.ok(await p.evaluate(() => pho.camera()[1] >= -0.8 && pho.direction()[1] > 0));
    await p.keyboard.press('b');
    const snap = (name) => p.screenshot({ path: output + 'sky-' + name + '.png' });
    await snap('day');
    const sky = () => p.screenshot({ clip: { x: 40, y: 8, width: 215, height: 102 } });
    const paused = await sky();
    await p.waitForTimeout(250);
    assert.deepEqual(await sky(), paused);
    await p.keyboard.press('h');
    await p.click('#more');
    await p.click('#motion');
    await p.keyboard.press('h');
    await p.waitForTimeout(850);
    assert.notDeepEqual(await sky(), paused);
    await p.keyboard.press('h');
    await p.evaluate(() => pho.setTime('dusk'));
    await p.keyboard.press('h');
    await snap('sunset');
    await p.keyboard.press('h');
    await p.evaluate(() => pho.setTime('night'));
    await p.waitForFunction(() => pho.night() === 1);
    await p.keyboard.press('h');
    await snap('night');
    await p.keyboard.press('Home');
    assert.ok(await p.evaluate(() => pho.direction()[1] < -0.4));
    await p.keyboard.press('h');
    await p.click('#more');
    await p.click('#coast');
    assert.ok(await p.evaluate(() => pho.direction()[1] > 0));
    assert.equal(p.url(), url);
    if (process.argv[2]) {
      const code = process.argv[2];
      await p.goto('http://localhost:3002/?sample=sky#' + code);
      await p.waitForFunction(() => window.pho);
      await p.keyboard.press('b');
      await p.keyboard.press('h');
      await snap('town');
      for (let i = 0; i < 3; i++) {
        await p.mouse.move(760, 360);
        await p.mouse.down();
        await p.mouse.move(600, 360, { steps: 8 });
        await p.mouse.up();
        await p.waitForTimeout(190);
        await p.keyboard.press('b');
        assert.ok(await p.evaluate(() => pho.camera()[1] >= -0.8));
      }
      await snap('side');
      await p.setViewportSize({ width: 390, height: 844 });
      await p.waitForFunction(() => innerWidth === 390 && document.querySelector('canvas').width === 780);
      assert.ok(await p.evaluate(() => pho.camera()[1] >= -0.8 && pho.direction()[1] > 0));
      await snap('portrait');
      assert.equal(p.url().split('#')[1], code);
    }
    assert.deepEqual(errors, []);
    console.log('Sea level, sky motion, light modes and camera reset passed.');
  } finally {
    await browser.close();
  }
})();
