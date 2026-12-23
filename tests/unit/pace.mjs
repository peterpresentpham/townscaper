import assert from 'node:assert/strict';
import { createPace } from '../../src/render/pace.ts';

/**
 * A screen of `hertz` and a graphics card that needs `cost` milliseconds for a picture. The browser holds back
 * the next tick while a picture is not done. Returns the share of ticks with a picture in the last seconds.
 */
function play(hertz, cost, seconds = 60, pace = createPace()) {
  const step = 1000 / hertz;
  let busy = 0,
    now = 1000,
    drawn = [];
  for (const end = now + seconds * 1000; now < end; now += step) {
    if (busy > now + step) continue;
    if (!pace.due(now, () => busy <= now)) continue;
    busy = Math.max(busy, now) + cost;
    drawn.push(now);
  }
  const gaps = drawn.slice(1).map((t, n) => t - drawn[n]),
    end = gaps.slice(-200),
    usual = end.reduce((a, b) => a + b) / end.length;
  return { pace, usual, uneven: end.filter((g) => Math.abs(g - usual) > 1).length / end.length };
}

const near = (a, b) => Math.abs(a - b) < 0.5;
const fast = play(120, 5);
assert(near(fast.usual, 1000 / 120) && fast.uneven === 0, 'a fast card uses every tick');
const slow = play(120, 12);
assert(near(slow.usual, 1000 / 60) && slow.uneven < 0.02, 'a slower one draws evenly on every second tick');
assert(near(play(60, 12).usual, 1000 / 60), 'on a usual screen every tick is used');
assert(play(60, 20).pace.every === 1, 'and it never drops below 50 pictures a second by choice');
assert(near(play(120, 4, 120, slow.pace).usual, 1000 / 120), 'it speeds up again when there is time to spare');
console.log('Rhythm of the pictures passed.');
