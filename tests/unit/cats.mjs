import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after } from 'node:test';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' });
after(() => vite.close());
const { settle, stroll } = await vite.ssrLoadModule('/src/cats/clowder.ts');
const { PACE } = await vite.ssrLoadModule('/src/cats/cat.ts');

test('cat.bin holds four cats, near and far, with joints and zones the game knows', () => {
  const file = readFileSync('src/cats/cat.bin'),
    data = file.buffer.slice(file.byteOffset, file.byteOffset + file.length);
  let at = 0;
  const skip = (bytes) => {
    const from = at;
    at += Math.ceil(bytes / 4) * 4;
    return from;
  };
  for (let n = 0; n < 8; n++) {
    const [corners, count] = new Uint32Array(data, skip(8), 2),
      position = new Int16Array(data, skip(6 * corners), 3 * corners),
      index = new Uint16Array(data, skip(2 * count), count);
    skip(4 * corners);
    const part = new Int8Array(data, skip(4 * corners), 4 * corners);
    skip(4 * corners);
    assert(index.every((i) => i < corners));
    assert(
      position.every((p, i) => i % 3 !== 1 || p > -200),
      'A cat sinks into the ground',
    );
    for (let v = 0; v < corners; v++) {
      assert(part[4 * v] >= 0 && part[4 * v] < 7);
      assert(part[4 * v + 2] >= 0 && part[4 * v + 2] < 5);
    }
    assert(n % 2 ? count / 3 < 900 : count / 3 < 3500);
  }
  assert.equal(at, data.byteLength);
});

const spots = Array.from({ length: 60 }, (_, n) => ({
  spot: {
    x: 3.1 * (n % 8),
    y: 0,
    z: 2.7 * Math.floor(n / 8),
    distanceTo(o) {
      return Math.hypot(this.x - o.x, this.z - o.z);
    },
  },
  facing: 0,
  rest: n % 3 ? 'lie' : 'sit',
  to: n % 5 ? undefined : {},
}));

test('the same town has the same cats, few and apart, whatever the order of its houses', () => {
  const cats = settle(spots);
  assert(cats.length > 2 && cats.length <= 6);
  assert.deepEqual(new Set(settle([...spots].reverse())), new Set(cats));
  for (const a of cats) for (const b of cats) assert(a === b || a.spot.distanceTo(b.spot) >= 4.5);
  assert.equal(settle(spots.slice(0, 4)).length, 0);
});

test('a strolling cat never jumps, and turns round only at the ends of its way', () => {
  const step = 0.02,
    length = 2.1;
  for (const own of [0, 0.37, 0.98]) {
    let before = stroll(0, length, own);
    for (let t = step; t < 130; t += step) {
      const now = stroll(t, length, own);
      assert(Math.abs(now.share - before.share) * length <= PACE * 0.95 * step + 1e-6);
      const turned = Math.abs(now.turn - before.turn);
      assert(Math.min(turned, Math.abs(turned - 2 * Math.PI)) < 0.12);
      if (now.turning) assert(now.share < 1e-9 || now.share > 1 - 1e-9);
      before = now;
    }
  }
});
