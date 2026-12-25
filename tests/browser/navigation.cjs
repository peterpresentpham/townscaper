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
    await page.goto('http://localhost:3002/?sample');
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
    const point = await page.evaluate(() => pho.project(-3, 1, 0));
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
    await page.mouse.click(...(await page.evaluate(() => pho.project(-3, 3, -1.4))));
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
    // Dragging turns the view. After R it moves the town, and the right button turns.
    await drag([680, 320], [560, 300]);
    await page.waitForTimeout(300);
    assert.notDeepEqual((await get()).dir, original.dir);
    await page.keyboard.press('Home');
    const start = await get();
    await page.keyboard.press('r');
    assert.equal(await page.getAttribute('#move', 'aria-pressed'), 'true');
    await drag([680, 320], [480, 290]);
    const moved = await get();
    assert.notDeepEqual(moved.focus, original.focus);
    assert.ok(moved.dir.every((v, i) => Math.abs(v - start.dir[i]) < 1e-6));
    await drag([480, 290], [600, 340], 'right');
    await page.waitForTimeout(300);
    assert.notDeepEqual((await get()).dir, moved.dir);
    assert.equal(page.url(), saved);
    // Zoom goes to the house under the pointer, and dragging never loses the town.
    await page.keyboard.press('Home');
    const spot = await page.evaluate(() => pho.project(-4, 0, 1));
    await page.mouse.move(...spot);
    for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -240);
    await page.waitForTimeout(400);
    const close = await get();
    assert.ok(Math.hypot(...close.pos.map((v, i) => v - close.focus[i])) < 12);
    const seen = await page.evaluate(() => pho.project(-4, 0, 1));
    assert.ok(Math.hypot(seen[0] - spot[0], seen[1] - spot[1]) < 200);
    for (let i = 0; i < 6; i++) await drag([480, 560], [480, 60]);
    await page.waitForTimeout(1200);
    const low = await get();
    assert.ok(low.focus[1] > -1.6 && low.pos[1] >= -0.8);
    assert.equal(page.url(), saved);
    await page.keyboard.press('Home');
    assert.deepEqual((await get()).pos, original.pos);
    const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    mobile.on('pageerror', (e) => errors.push(e.message));
    await mobile.goto('http://localhost:3002/?sample');
    await mobile.waitForFunction(() => window.pho);
    const savedTouch = mobile.url();
    await mobile.tap('#explore');
    await mobile.touchscreen.tap(...(await mobile.evaluate(() => pho.project(-3, 1, 0))));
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
    await mobile.tap('#move');
    const idle = await mobile.evaluate(() => ({ dir: pho.direction(), focus: pho.focus() }));
    await touch('touchStart', [300, 420]);
    await touch('touchMove', [182, 370]);
    await touch('touchEnd');
    const slid = await mobile.evaluate(() => ({ dir: pho.direction(), focus: pho.focus() }));
    assert.notDeepEqual(slid.focus, idle.focus);
    assert.ok(slid.dir.every((v, i) => Math.abs(v - idle.dir[i]) < 1e-6));
    // A resting finger takes aim: the view stands still, and only lifting it builds.
    await mobile.tap('#turn');
    // The slide has pushed the houses off the narrow screen.
    await mobile.keyboard.press('Home');
    const [x, y] = await mobile.evaluate(() => pho.project(-4, 0, 1));
    const lens = () => mobile.evaluate(() => !document.getElementById('lens').hidden);
    await touch('touchStart', [x, y]);
    await mobile.waitForFunction(() => !document.getElementById('lens').hidden);
    const aimed = await mobile.evaluate(() => pho.camera());
    await touch('touchMove', [x + 40, y + 30]);
    await mobile.waitForTimeout(200);
    const still = await mobile.evaluate(() => pho.camera());
    assert.ok(still.every((v, i) => Math.abs(v - aimed[i]) < 0.05));
    // A second finger calls it off.
    await touch('touchStart', [x + 40, y + 30], [x + 120, y]);
    await touch('touchEnd');
    assert.equal(await lens(), false);
    assert.equal(await mobile.isEnabled('#undo'), false);
    await touch('touchStart', [x, y]);
    await mobile.waitForFunction(() => !document.getElementById('lens').hidden);
    await touch('touchEnd');
    assert.equal(await lens(), false);
    await mobile.tap('#undo');
    assert.equal(mobile.url(), savedTouch);
    // Two fingers move the view while painting, without leaving paint behind.
    await mobile.tap('#road');
    await touch('touchStart', [150, 430], [240, 430]);
    await touch('touchMove', [190, 400], [280, 400]);
    await touch('touchEnd');
    assert.equal(mobile.url(), savedTouch);
    assert.deepEqual(errors, []);
    console.log('Camera checks passed on desktop and emulated touch screen.');
  } finally {
    await browser.close();
  }
})();
