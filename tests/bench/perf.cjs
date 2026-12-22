const { chromium } = require('playwright');
const fs = require('node:fs');
const os = require('node:os');
const assert = require('node:assert/strict');
const { patch, front, settle, open, view } = require('../scenes.cjs');
const run = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || 'run-' + Date.now();
assert(/^[\w-]+$/.test(run), 'Use a new run name');
const output = 'artifacts/' + run;
const quick = process.argv.includes('--quick');
const duration = quick ? 1800 : 20000,
  warm = quick ? 600 : 5000,
  runs = quick ? 1 : 3;
const save = (name, data) => fs.writeFileSync(output + '/' + name + '.json', JSON.stringify(data, null, 2));
function summary(rows) {
  const metrics = {};
  for (const k of new Set(rows.flatMap(Object.keys))) {
    const a = rows
      .map((r) => r[k])
      .filter(Number.isFinite)
      .sort((a, b) => a - b);
    const pct = (q) => +a[Math.ceil(q * a.length) - 1].toFixed(3);
    metrics[k] = { n: a.length, p50: pct(0.5), p95: pct(0.95), p99: pct(0.99), max: pct(1) };
  }
  return {
    frames: rows.length,
    mirrors: rows.filter((r) => r.mirror).length,
    shadows: rows.filter((r) => r.shadow).length,
    metrics,
  };
}
async function clip(p, name, poses) {
  // Capture in a separate pass so recording does not affect frame timings.
  const data = await p.evaluate(async (path) => {
    const stream = document.querySelector('canvas').captureStream(24);
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise((resolve) => {
      rec.onstop = resolve;
    });
    rec.start();
    if (path) {
      for (const pose of path) {
        pho.bench.view(...pose);
        await new Promise(requestAnimationFrame);
      }
    } else {
      pho.bench.spin(0.45);
      await new Promise((resolve) => setTimeout(resolve, 2500));
      pho.bench.spin(0);
    }
    rec.stop();
    await done;
    stream.getTracks().forEach((t) => t.stop());
    const reader = new FileReader();
    return new Promise((resolve) => {
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob(chunks));
    });
  }, poses);
  assert(data.length > 100);
  fs.writeFileSync(output + '/' + name + '.webm', Buffer.from(data, 'base64'));
}
(async () => {
  fs.mkdirSync(output, { recursive: true });
  assert(!fs.existsSync(output + '/manifest.json'), 'Choose a fresh output folder');
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 400));
    });
    const manifest = {
      chrome: browser.version(),
      host: os.platform(),
      cpu: os.cpus()[0].model,
      display: process.env.DISPLAY_INFO || 'headless, refresh rate and power unknown',
      duration,
      warm,
      runs,
      scenes: {},
    };
    const state = () => p.evaluate(() => pho.bench.state());
    const shot = async (name) => {
      await settle(p);
      const data = await state();
      const { Town } = require('../../src/core/town.ts');
      const t = new Town();
      assert(t.load(data.code));
      data.floors = t.cells.reduce((n, c) => n + c.rooms.filter((r) => r !== null).length, 0);
      manifest.scenes[name] = data;
      await p.screenshot({ path: output + '/' + name + '.png' });
      save('manifest', manifest);
      assert.deepEqual(errors, []);
    };
    for (const grid of [true, false]) {
      const suffix = grid ? 'v4' : 'v3';
      const t = await open(p, 'A', grid);
      for (const angle of [0, 45, 75, -1]) {
        await view(p, front(t, patch(117), Math.max(0, angle), 4.4, angle < 0 ? -1.7 : 0));
        await shot('A-' + suffix + '-' + (angle < 0 ? 'below' : angle));
      }
      await open(p, 'B', grid);
      await shot('B-' + suffix);
    }
    for (const key of ['flowers', 'tree', 'C', 'empty', 'towers', 'D', 'E', 'F']) {
      const t = await open(p, key);
      if (key === 'flowers') await view(p, front(t, patch(118), 18, 5));
      if (key === 'tree') {
        const i = t.cells.findIndex((c) => c.t === 'road');
        const [x, z] = t.warpOf(i)(0, 0);
        await view(p, [
          [x - 3, 3, z + 7],
          [x, 1, z],
        ]);
      }
      if (key === 'E') await p.keyboard.press('g');
      await shot(key);
      if (key === 'C' || key === 'D') {
        await p.keyboard.press('b');
        await shot(key + '-sea');
      }
      if (key === 'D') {
        await p.keyboard.press('f');
        await shot('D-free');
        for (const time of ['sunset', 'night']) {
          await open(p, key, true, '&' + time);
          await shot('D-' + time);
        }
      }
      if (key === 'E') {
        await p.evaluate(() => {
          document.getElementById('birdNext').click();
          document.getElementById('birdNext').click();
        });
        await p.evaluate(async () => {
          for (let i = 0; i < 12; i++) {
            pho.bench.step();
            await new Promise(requestAnimationFrame);
          }
        });
        await shot('E-flight');
      }
    }
    await open(p, 'A');
    await clip(p, 'orbit');
    const facade = await open(p, 'A');
    await view(p, front(facade, patch(117), 35, 4.4));
    await clip(
      p,
      'zoom',
      Array.from({ length: 240 }, (_, n) => {
        const alpha = (1 - Math.cos((Math.PI * n) / 239)) / 2;
        return front(facade, patch(117), 35 - alpha * 58, 4.4 * Math.pow(9, alpha), alpha * 6);
      }),
    );
    console.log('Captured', Object.keys(manifest.scenes).length, 'views', output);
    const results = {};
    for (const key of (process.env.SCENES || 'D,A,B,C,E,F').split(',')) {
      results[key] = [];
      for (let r = 0; r < runs; r++) {
        const t = await open(p, key);
        if (key === 'A') await view(p, front(t, patch(117), 25, 4.4));
        if (key === 'C') await p.keyboard.press('b');
        if (key === 'E') {
          await p.keyboard.press('g');
          await p.evaluate(() => {
            document.getElementById('birdNext').click();
            document.getElementById('birdNext').click();
          });
        }
        await p.evaluate((k) => {
          document.getElementById('motion').click();
          if (k !== 'E') pho.bench.spin(k === 'A' ? 0.09 : 0.315);
        }, key);
        await p.waitForTimeout(warm);
        const initial = await state();
        assert(initial.elapsed > 0 && initial.elapsed < warm / 1000 + 1, 'Check motion and simulation reset');
        await p.evaluate(() => pho.bench.start());
        await p.waitForTimeout(duration);
        await p.evaluate(() => pho.bench.stop());
        await settle(p, 6);
        const frames = await p.evaluate(() => pho.bench.read());
        assert(frames.length > 1);
        save(key + '-' + r, frames);
        const stats = summary(frames);
        results[key].push({ initial, ...stats });
        console.log(key, r, stats.metrics.frameMs);
        save('summary', results);
        assert.deepEqual(errors, []);
      }
    }
    const t = await open(p, 'F');
    const initial = await state();
    const cell = patch(89);
    assert(t.has(cell, 0));
    const cycles = quick ? 3 : 100;
    const checkpoints = await p.evaluate(
      async ([n, cell]) => {
        const b = pho.bench,
          log = [];
        b.start();
        for (let i = 0; i < n; i++) {
          for (const action of ['add', 'undo', 'redo', 'remove', 'grid', 'grid']) {
            b.edit(action, cell);
            await new Promise(requestAnimationFrame);
          }
          if (i % 10 === 0 || i === n - 1) log.push([i + 1, b.state().memory]);
        }
        b.stop();
        return log;
      },
      [cycles, cell],
    );
    const end = await state();
    assert.equal(end.code, t.encode());
    const frames = await p.evaluate(() => pho.bench.read());
    const edits = {};
    // Each action submits exactly one frame. Distinguish normal edits from whole-grid replacement.
    const submitted = frames.filter((f) => f.editToSubmitMs != null);
    assert.equal(submitted.length, cycles * 6);
    for (const [index, action] of ['add', 'undo', 'redo', 'remove', 'switchGrid', 'restoreGrid'].entries())
      edits[action] = summary(submitted.filter((_, i) => i % 6 === index));
    save('edits', { cycles, initial, end, checkpoints, edits, ...summary(frames) });
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
