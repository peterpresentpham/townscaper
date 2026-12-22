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
      const i = cellAt(-2, 1);
      t.build(i, 0, 1);
      t.build(i, 1, 1);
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
    await p.screenshot({ path: output + 'detail-' + (process.argv[2] || 'after') + '.png' });
    await p.mouse.move(480, 360);
    await p.mouse.down({ button: 'right' });
    await p.mouse.move(480, 680, { steps: 8 });
    await p.mouse.up({ button: 'right' });
    await p.mouse.move(5, 5);
    await p.waitForTimeout(1200);
    await p.screenshot({ path: output + 'roof-detail.png' });
    if (errors.length) throw Error(errors[0]);
  } finally {
    await browser.close();
  }
})();
