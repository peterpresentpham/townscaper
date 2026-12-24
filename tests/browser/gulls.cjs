const { chromium } = require('playwright');
const { cellX, cellZ } = require('../../src/core/grid.ts');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 640 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text().slice(0, 1200));
        errors.push(m.text());
      }
    });
    await p.goto('http://localhost:3002/?sample');
    await p.waitForFunction(() => window.pho);
    const url = p.url();
    const state = () => p.evaluate(() => pho.birds());
    const first = await state();
    assert.equal(first.length, 16);
    // One starts at rest on a roof, and with motion off nobody moves.
    assert.equal(first[0].fold, 1);
    await p.waitForTimeout(170);
    assert.deepEqual(await state(), first);
    const roost = (await state())[0].ridge;
    const place = [cellX(roost), cellZ(roost)];
    const xy = await p.evaluate(([x, z]) => {
      const { pos } = pho.birds()[0];
      for (let n = 0; n <= 40; n++) {
        const point = pho.project(x, z, pos[1] - 0.35 - n * 0.04);
        const hit = pho.hit(...point);
        if (hit && hit.x === x && hit.z === z && hit.face === 'top') return point;
      }
      throw Error('Roof is occluded');
    }, place);
    await p.mouse.click(...xy);
    await p.waitForFunction((original) => location.href !== original, url);
    assert.notEqual(p.url(), url);
    assert.notEqual((await state())[0].ridge, roost);
    await p.click('#undo');
    await p.waitForURL(url);
    assert.equal(p.url(), url);
    console.log('Resting and startled gulls passed');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
