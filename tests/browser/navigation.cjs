const output = (process.env.ARTIFACTS || 'artifacts/regression') + '/';
const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const page = await browser.newPage({ viewport: { width: 960, height: 660 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.goto('http://127.0.0.1:5173/?sample');
    await page.waitForFunction(() => window.pho);
    const get = () => page.evaluate(() => ({ pos: pho.camera(), dir: pho.direction(), focus: pho.focus() }));
    const snap = (name) => page.screenshot({ path: output + 'navigation-' + name + '.png' });
    const saved = page.url(),
      original = await get();
    const drag = async (from, to, button = 'left') => {
      await page.mouse.move(...from);
      await page.mouse.down({ button });
      await page.mouse.move(...to, { steps: 8 });
      await page.mouse.up({ button });
    };
    await page.keyboard.press('f');
    assert.equal(await page.getAttribute('#explore', 'aria-pressed'), 'true');
    assert.equal(await page.isVisible('#tools'), false);
    await snap('free');
    const point = await page.evaluate(() => pho.project(7, 7, 0));
    await page.mouse.click(...point);
    const yard = await get();
    assert.ok(Math.abs(yard.pos[1] - 1.35) < 0.06);
    await snap('yard');
    await page.mouse.move(125, 320);
    await page.mouse.down();
    await page.mouse.move(785, 320, { steps: 8 });
    await page.mouse.up();
    const behind = await get();
    assert.deepEqual(behind.pos, yard.pos);
    assert.ok(behind.dir[2] * yard.dir[2] < 0);
    await snap('reverse');
    const hold = async (code) => {
      await page.keyboard.down(code);
      await page.evaluate(
        () =>
          new Promise((resolve) => {
            let n = 0;
            function frame() {
              if (++n >= 9) resolve();
              else requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
          }),
      );
      await page.keyboard.up(code);
    };
    await hold('w');
    const walk = await get();
    assert.ok(walk.pos[2] > behind.pos[2]);
    await hold('e');
    assert.ok((await get()).pos[1] > walk.pos[1]);
    await hold('q');
    const lower = await get();
    await page.mouse.wheel(0, 160);
    await page.waitForFunction((z) => pho.camera()[2] < z, lower.pos[2]);
    await page.mouse.click(460, 320, { button: 'right' });
    assert.equal(page.url(), saved);
    await page.keyboard.press('Escape');
    assert.deepEqual((await get()).pos, original.pos);
    assert.ok(await page.isVisible('#tools'));
    await page.keyboard.down('Shift');
    await page.mouse.click(...(await page.evaluate(() => pho.project(4, 10, -1.4))));
    await page.keyboard.up('Shift');
    assert.notDeepEqual((await get()).focus, original.focus);
    assert.equal(page.url(), saved);
    await page.keyboard.press('Home');
    assert.deepEqual((await get()).pos, original.pos);
    await page.click('#road');
    await page.click('#explore');
    await page.mouse.click(...point);
    await page.click('#overview');
    assert.equal(page.url(), saved);
    assert.equal(await page.getAttribute('#road', 'aria-pressed'), 'true');
    assert.deepEqual(errors, []);
    await page.click('#house');
    await drag([680, 320], [480, 290]);
    const rotated = await get();
    assert.deepEqual(rotated.focus, original.focus);
    assert.notDeepEqual(rotated.dir, original.dir);
    await drag([480, 290], [600, 340], 'right');
    assert.notDeepEqual((await get()).focus, rotated.focus);
    assert.equal(page.url(), saved);
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.goto('http://127.0.0.1:5173/?sample');
    await mobile.waitForFunction(() => window.pho);
    const savedTouch = mobile.url();
    await mobile.tap('#explore');
    await mobile.touchscreen.tap(...(await mobile.evaluate(() => pho.project(7, 7, 0))));
    assert.ok(Math.abs((await mobile.evaluate(() => pho.camera()))[1] - 1.35) < 0.06);
    await mobile.waitForSelector('#navigation');
    assert.deepEqual(await mobile.evaluate(() => [innerWidth, innerHeight]), [390, 844]);
    await mobile.screenshot({ path: output + 'navigation-mobile.png' });
    const session = await mobile.context().newCDPSession(mobile);
    const touch = (type, ...points) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      });
    await touch('touchStart', [98, 450]);
    await touch('touchMove', [288, 450]);
    await touch('touchEnd');
    assert.ok((await mobile.evaluate(() => pho.direction()))[2] > 0);
    const beforePinch = await mobile.evaluate(() => pho.camera());
    await touch('touchStart', [150, 430], [250, 430]);
    await touch('touchMove', [104, 430], [296, 430]);
    await touch('touchEnd');
    assert.notDeepEqual(await mobile.evaluate(() => pho.camera()), beforePinch);
    await mobile.tap('#explore');
    assert.ok(await mobile.isVisible('#tools'));
    const idle = await mobile.evaluate(() => ({ dir: pho.direction(), focus: pho.focus() }));
    await touch('touchStart', [300, 420]);
    await touch('touchMove', [182, 370]);
    await touch('touchEnd');
    const moved = await mobile.evaluate(() => ({ dir: pho.direction(), focus: pho.focus() }));
    assert.deepEqual(moved.focus, idle.focus);
    assert.notDeepEqual(moved.dir, idle.dir);
    assert.equal(mobile.url(), savedTouch);
    assert.deepEqual(errors, []);
    console.log('Camera checks passed on desktop and emulated touch screen.');
  } finally {
    await browser.close();
  }
})();
