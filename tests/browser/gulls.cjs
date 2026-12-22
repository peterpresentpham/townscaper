const output = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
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
    await p.goto('http://127.0.0.1:3002/?sample');
    await p.waitForFunction(() => window.pho);
    const url = p.url();
    const state = () => p.evaluate(() => pho.birds());
    const shot = async (name) => {
      await p.waitForTimeout(260);
      await p.screenshot({ path: output + 'gull-' + name + '.png' });
    };
    const before = await p.evaluate(() => pho.camera());
    await p.keyboard.press('g');
    await shot('rest');
    const first = await state();
    assert.equal(first.length, 16);
    assert.equal(first[0].fold, 1);
    assert.equal(await p.isVisible('#tools'), false);
    await p.waitForTimeout(170);
    assert.deepEqual(await state(), first);
    assert.ok(await p.isVisible('#birdBar'));
    await p.click('#birdNext');
    await p.click('#birdNext');
    await shot('flight');
    await p.click('#scatter');
    await p.waitForTimeout(500);
    await shot('flap');
    assert.ok((await state()).every((b) => b.ridge < 0));
    await p.mouse.click(480, 320);
    await p.waitForFunction(() => pho.birds()[2].ridge >= 0);
    await p.waitForFunction(() => pho.birds()[2].fold > 0.98, null, { timeout: 30000 });
    await shot('landed');
    await p.click('#birdPause');
    await p.waitForSelector('#birdResume');
    const still = await state();
    await p.waitForTimeout(240);
    assert.deepEqual(await state(), still);
    await p.click('#birdAction');
    assert.equal((await state())[2].ridge, -1);
    await p.keyboard.press('Escape');
    assert.deepEqual(before, await p.evaluate(() => pho.camera()));
    await p.keyboard.press('h');
    await shot('town');
    assert.equal(url, p.url());
    await p.keyboard.press('h');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click('#birds');
    await shot('mobile');
    assert.ok(await p.evaluate(() => document.getElementById('birdBar').getBoundingClientRect().left >= 0));
    await p.click('#birdClose');
    await p.setViewportSize({ width: 960, height: 640 });
    await p.reload();
    await p.waitForFunction(() => window.pho);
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
    console.log('Birdwatch, landing, scatter, mobile and build tests passed');
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
