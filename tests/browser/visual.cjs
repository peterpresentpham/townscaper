const output = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
// Run with Vite on port 3002 and Playwright available to Node.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const frames = (n) =>
      p.evaluate(
        (n) =>
          new Promise((resolve) => {
            const times = [];
            let last = performance.now();
            function next(t) {
              times.push(t - last);
              last = t;
              if (times.length < n) requestAnimationFrame(next);
              else resolve(times.slice(1).sort((a, b) => a - b));
            }
            requestAnimationFrame(next);
          }),
        n,
      );
    const snap = async (name) => {
      await frames(3);
      await p.screenshot({ path: output + name + '.png' });
    };
    await p.goto('http://localhost:3002/');
    await p.waitForFunction(() => window.pho);
    console.log(await p.evaluate(() => pho.stats()));
    await p.keyboard.press('h');
    await snap('bay-day');
    await p.keyboard.press('h');
    await p.evaluate(() => pho.setTime('dusk'));
    await p.keyboard.press('h');
    await snap('bay-sunset');
    await p.keyboard.press('h');
    // The switch keeps the menu open.
    await p.click('#more');
    for (const on of [false, true]) {
      await p.click('#ultra');
      assert.equal(await p.getAttribute('#ultra', 'aria-pressed'), String(on));
      await frames(3);
    }
    const town = () => p.evaluate(() => localStorage.getItem('vinh-may')),
      saved = await town(),
      savedLink = 'http://localhost:3002/#' + saved;
    assert(!p.url().includes('#'), 'a saved town needs no place in the address');
    await p.click('.sw:last-child');
    const xy = await p.evaluate(() => pho.project(-3, 3, -1.4));
    await p.mouse.click(...xy);
    assert.equal(await p.evaluate(() => pho.cell(-3, 3).rooms[0]), 9);
    await p.click('#undo');
    assert.equal(await town(), saved);
    await p.click('#redo');
    await p.reload();
    await p.waitForFunction(() => window.pho);
    assert.equal(await p.evaluate(() => pho.cell(-3, 3).rooms[0]), 9);
    await p.goto(savedLink);
    await p.reload();
    await p.waitForFunction(() => window.pho);
    await p.evaluate(() => pho.setTime('night'));
    await p.waitForFunction(() => pho.night() === 1);
    await p.keyboard.press('h');
    await snap('bay-night');
    await p.keyboard.press('h');
    await p.goto(savedLink);
    await p.reload();
    await p.waitForFunction(() => window.pho);
    await p.setViewportSize({ width: 390, height: 844 });
    await p.click('#more');
    await p.click('#frame');
    await snap('bay-mobile');
    await p.setViewportSize({ width: 960, height: 660 });
    await p.reload();
    await p.waitForFunction(() => window.pho);
    await p.mouse.move(480, 330);
    await p.mouse.wheel(0, -1000);
    await p.mouse.move(1, 1);
    await p.keyboard.press('h');
    await snap('bay-close');
    const curved = await p.evaluate(async () => {
      const { Town } = await import('/src/core/town.ts');
      const town = new Town();
      town.starter();
      town.irregular = false;
      return town.encode();
    });
    await p.goto('http://localhost:3002/?sample#' + curved);
    await p.waitForFunction(() => window.pho);
    assert.equal(p.url().split('#')[1], curved);
    await p.keyboard.press('h');
    await snap('bay-arcade');
    await p.keyboard.press('h');
    await p.click('#more');
    await p.click('#grid');
    assert(p.url().includes('#6.'));
    await p.click('#undo');
    assert.equal(p.url().split('#')[1], curved);
    await p.keyboard.press('h');
    const times = await p.evaluate(
      () =>
        new Promise((resolve) => {
          const values = [];
          let last = performance.now();
          function next(t) {
            pho.rotate(0.036);
            values.push(t - last);
            last = t;
            if (values.length < 61) requestAnimationFrame(next);
            else resolve(values.slice(1).sort((a, b) => a - b));
          }
          requestAnimationFrame(next);
        }),
    );
    console.log('Orbit frame ms (headless) median / p95', times[30], times[56]);
    const timings = await frames(31);
    console.log('Idle frame ms (headless) median / p95', timings[15], timings[28]);
    const fixture = await p.evaluate(async () => {
      const { Town } = await import('/src/core/town.ts');
      const { cellAt } = await import('/src/core/grid.ts');
      const town = new Town();
      for (const [x, z] of [
        [3, 5],
        [4, 5],
        [5, 5],
        [4, 6],
        [4, 7],
        [7, 4],
        [7, 5],
        [7, 6],
        [8, 6],
        [9, 6],
        [6, 8],
        [7, 8],
        [8, 8],
        [6, 9],
        [8, 9],
        [6, 10],
        [7, 10],
        [8, 10],
      ]) {
        town.build(cellAt(x - 7, z - 7), 0, x < 6 ? 4 : z < 8 ? 1 : 5);
      }
      town.setBase(cellAt(0, 2), 'road');
      return town.encode();
    });
    await p.goto('http://localhost:3002/?sample=roof#' + fixture);
    await p.waitForFunction(() => window.pho);
    assert((await p.evaluate(() => pho.features())).includes('courtyard'));
    await p.keyboard.press('h');
    await snap('bay-roofs');
    const towers = await p.evaluate(async () => {
      const { Town } = await import('/src/core/town.ts');
      const { cellAt } = await import('/src/core/grid.ts');
      const town = new Town();
      for (const [x, z, floors, tone] of [
        [-1, -1, 6, 0],
        [1, -1, 5, 1],
        [0, 0, 2, 3],
        [-1, 0, 3, 4],
      ]) {
        for (let f = 0; f < floors; f++) town.build(cellAt(x, z), f, tone);
      }
      for (const [x, z] of [
        [-2, -1],
        [0, -1],
        [-2, 0],
        [1, 0],
        [-2, 1],
        [-1, 1],
        [0, 1],
        [1, 1],
      ])
        town.setBase(cellAt(x, z), 'road');
      return town.encode();
    });
    await p.goto('http://localhost:3002/?sample=towers#' + towers);
    await p.waitForFunction(() => window.pho);
    await p.click('#more');
    await p.click('#motion');
    assert.equal(await p.getAttribute('#motion', 'aria-pressed'), 'false');
    await p.keyboard.press('h');
    await snap('bay-towers');
    const deck = await p.evaluate(async () => {
      const { Town } = await import('/src/core/town.ts');
      const { cellAt } = await import('/src/core/grid.ts');
      const town = new Town();
      for (let z = 6; z < 8; z++) for (let x = 5; x < 9; x++) town.build(cellAt(x - 7, z - 7), 2, x < 7 ? 0 : 3);
      town.build(cellAt(-1, -1), 3, 0);
      return town.encode();
    });
    await p.goto('http://localhost:3002/?sample=deck#' + deck);
    await p.waitForFunction(() => window.pho);
    await p.keyboard.press('h');
    await snap('bay-deck');
    console.log('deck', deck);
    console.log(errors);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
