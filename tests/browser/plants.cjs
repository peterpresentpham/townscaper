const output = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 720 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.goto('http://127.0.0.1:3002/?sample');
    await p.waitForFunction(() => window.pho);
    const code = await p.evaluate(async () => {
      const { Town } = await import('/src/core/town.ts');
      const { cellAt } = await import('/src/core/grid.ts');
      const t = new Town();
      const i = cellAt(-1, 1);
      t.build(i, 0, 2);
      t.build(i, 1, 2);
      return t.encode();
    });
    await p.goto('http://127.0.0.1:3002/?sample=detail#' + code);
    await p.waitForFunction(() => window.pho);
    await p.keyboard.press('h');
    await p.mouse.move(480, 360);
    for (let n = 0; n < 6; n++) await p.mouse.wheel(0, -650);
    await p.mouse.move(5, 5);
    await p.waitForTimeout(500);
    console.log(code, await p.evaluate(() => pho.camera()), errors);
    await p.screenshot({ path: output + 'flowers-' + (process.argv[2] || 'after') + '.png' });
    await p.mouse.move(480, 360);
    const garden = await p.evaluate(async () => {
      const { Town } = await import('/src/core/town.ts');
      const { cellAt, hash } = await import('/src/core/grid.ts');
      const t = new Town();
      const i = t.cells.findIndex((_, i) => i > cellAt(-3, -2) && hash(i, 18) < 0.3);
      t.setBase(i, 'road');
      return t.encode();
    });
    await p.goto('http://127.0.0.1:3002/?sample=tree#' + garden);
    await p.waitForFunction(() => window.pho);
    await p.keyboard.press('h');
    await p.mouse.move(480, 360);
    for (let n = 0; n < 6; n++) await p.mouse.wheel(0, -650);
    await p.mouse.move(5, 5);
    await p.waitForTimeout(500);
    await p.mouse.move(480, 360);
    await p.mouse.down({ button: 'right' });
    await p.mouse.move(480, 488, { steps: 6 });
    await p.mouse.up({ button: 'right' });
    await p.waitForTimeout(900);
    console.log(garden, errors);
    await p.screenshot({ path: output + 'tree-' + (process.argv[2] || 'after') + '.png' });
    if (errors.length) throw Error(errors[0]);
  } finally {
    await browser.close();
  }
})();
