import assert from 'node:assert/strict';
import { leastGap } from '../../src/render/ease.ts';
import { createPace } from '../../src/render/pace.ts';

/**
 * A screen of `hertz` and a graphics card that needs `cost` milliseconds for a picture. The browser holds back
 * the next tick while a picture is not done. Returns the share of ticks with a picture in the last seconds.
 */
function play(hertz, cost, seconds = 60, pace = createPace(), least = 0) {
  const step = 1000 / hertz;
  let busy = 0,
    now = 1000,
    drawn = [];
  for (const end = now + seconds * 1000; now < end; now += step) {
    if (busy > now + step) continue;
    if (!pace.due(now, () => busy <= now, least)) continue;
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

// Nobody plays: fewer pictures, evenly spread, on any screen.
for (const hertz of [60, 120])
  for (const fps of [60, 30, 15]) {
    const calm = play(hertz, 5, 60, createPace(), 1000 / fps);
    assert(near(calm.usual, 1000 / fps) && calm.uneven === 0, `${fps} pictures a second at ${hertz} Hz`);
  }
// What was learnt about the card is kept meanwhile, so a turn of the view starts off smoothly.
const learnt = play(120, 12).pace;
play(120, 12, 60, learnt, 1000 / 15);
assert.equal(learnt.every, 2);
assert(near(play(120, 5, 5, play(120, 5, 60, createPace(), 1000 / 30).pace).usual, 1000 / 120), 'full speed at once');

const player = { untouched: 1, still: 5, focused: true, special: false },
  gap = (change) => Math.round(1000 / leastGap({ ...player, ...change }));
assert.equal(leastGap({ ...player, still: 0, untouched: 999 }), 0);
assert.equal(gap({}), 60);
assert.equal(gap({ untouched: 21 }), 30);
assert.equal(gap({ untouched: 181 }), 15);
assert.equal(gap({ untouched: 3, focused: false }), 30);
assert.equal(gap({ untouched: 1, focused: false }), 60, 'the pointer over a window in the background still plays');
assert.equal(gap({ untouched: 999, focused: false, special: true }), 60);
console.log('Rhythm of the pictures passed.');
