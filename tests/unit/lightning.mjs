// Lightning: how it is built, how rare it is, and that it never flickers fast.
import assert from 'node:assert/strict';
import { FLASH_LASTS, flashLight, growFlash, MOST_PIECES } from '../../src/environment/lightningShape.ts';
import { createWeather } from '../../src/environment/weather.ts';

let state = 7;
const chance = () => (state = (state * 48271) % 2147483647) / 2147483647;

for (let n = 0; n < 500; n++) {
  const bolt = growFlash('bolt', chance),
    trunk = bolt.filter((piece) => piece.trunk);
  assert(bolt.length <= MOST_PIECES);
  assert(trunk[0].from[1] > 0.3 && Math.abs(trunk.at(-1).to[1]) < 0.01, 'from the clouds down to the sea');
  trunk.forEach((piece, i) => assert(!i || piece.from === trunk[i - 1].to, 'the trunk is whole'));
  assert(
    bolt.every(({ to, trunk }) => trunk || to[1] > 0),
    'no branch dips into the sea',
  );
  assert(trunk[0].power < 0.1 && trunk.at(-1).power === 1, 'its top hides in the cloud');
  const veins = growFlash('veins', chance);
  assert(veins.length > 60 && veins.length <= MOST_PIECES);
  assert(
    veins.every(({ to }) => Math.abs(to[1]) < 0.17),
    'veins stay below the clouds, above the sea',
  );
}

// Fewer than three times brighter again within a second, and dark at the end.
for (const kind of ['veins', 'bolt']) {
  let rises = 0,
    rising = false,
    before = 0;
  for (let age = 0; age <= FLASH_LASTS; age += 0.01) {
    const { trunk, reached } = flashLight(kind, age),
      now = trunk * Math.min(1, reached);
    if (now > before && !rising) rises++;
    rising = now > before;
    before = now;
  }
  assert(rises <= 2, `${kind} lights up ${rises} times`);
  assert(before < 0.02);
}

// Most flashes only light the clouds. Veins come now and then, a bolt hardly ever.
const count = { sheet: 0, veins: 0, bolt: 0 };
let clock = 0,
  last = -Infinity;
Math.random = chance;
const weather = createWeather('storm', (flash) => {
  count[flash]++;
  assert(clock - last >= 6.9, 'flashes stay far apart');
  last = clock;
});
weather.update(1, true);
for (; clock < 200000; clock += 0.1) weather.update(0.1);
const all = count.sheet + count.veins + count.bolt;
assert(count.veins / all > 0.25 && count.veins / all < 0.35);
assert(count.bolt / all > 0.025 && count.bolt / all < 0.055);
weather.flashOnly('bolt');
const { sheet } = count;
last = -Infinity;
for (let end = clock + 100; clock < end; clock += 0.1) weather.update(0.1);
assert.equal(count.sheet, sheet, 'test pages get the kind they ask for');
console.log('Lightning passed:', JSON.stringify(count));
