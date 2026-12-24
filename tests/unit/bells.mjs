import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
after(() => vite.close());
const { passed, strokes } = await vite.ssrLoadModule('/src/sound/bells.ts');
const { crafts } = await vite.ssrLoadModule('/src/sound/crafts.ts');

test('the clock strikes once as the hour goes by, also at midnight, and not after a jump in time', () => {
  assert.ok(passed(6, 5.999, 6.001));
  assert.ok(passed(6, 5.999, 6));
  assert.ok(!passed(6, 6, 6.002));
  assert.ok(passed(0, 23.999, 0.001));
  assert.ok(!passed(6, 5, 7));
  assert.ok(!passed(6, 6.1, 5.9));
  assert.ok(!passed(6, 6, 6));
});
test('it strikes as often as its face shows', () => {
  assert.deepEqual([0, 6, 12, 18].map(strokes), [12, 6, 12, 6]);
});
test('every sound of work, rope and bell is audible, finite and ends in silence', () => {
  const rate = 22050;
  const made = {
    ...Object.fromEntries(['brick', 'slab', 'rubble', 'pour'].map((w) => [w, crafts.lay(rate, w)])),
    bell: crafts.ring(rate, 329.6),
    tap: crafts.tap(rate),
    creak: crafts.creak(rate),
  };
  for (const [name, [data]] of Object.entries(made)) {
    const peak = data.reduce((most, v) => Math.max(most, Math.abs(v)), 0);
    assert.ok(peak > 0.15 && peak < 2.5, `${name}: peak ${peak}`);
    assert.ok(Math.abs(data.at(-1)) < 0.01, `${name}: ends with a click`);
  }
});
