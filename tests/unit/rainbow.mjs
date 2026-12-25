// A rainbow takes sunshine and drops together, stands still, and fades where it is.
import assert from 'node:assert/strict';
import { daylightAt, DAY_LENGTH } from '../../src/environment/daylight.ts';
import { createBowPlace } from '../../src/environment/rainbow.ts';
import { createWeather } from '../../src/environment/weather.ts';

const STEP = 0.05;
/** Seconds of `kind`, then of `next`, from `hour` on. Returns what was to be seen at every step. */
function watch(kind, next, hour, seconds = 100) {
  const weather = createWeather(kind, () => {}),
    place = createBowPlace(),
    story = [];
  weather.update(1, true);
  for (let t = -30; t < seconds; t += STEP) {
    if (t >= 0 && weather.choice !== next) weather.choose(next);
    weather.update(STEP);
    const { sun } = daylightAt(hour + (t * 24) / DAY_LENGTH);
    const seen = place.update(STEP, weather.now.rainbow, sun);
    story.push({ t, seen, sun: place.sun.clone(), overcast: weather.now.overcast, level: weather.now.rainbow });
  }
  return story;
}
for (const [kind, hour] of [
  ['rain', 7],
  ['rain', 16],
  ['storm', 16],
]) {
  const story = watch(kind, 'clear', hour),
    bow = story.filter(({ seen }) => seen > 0.01),
    best = Math.max(...bow.map(({ seen }) => seen)),
    top = story.findIndex(({ seen }) => seen === best);
  assert(best > 0.8, `${kind} at ${hour}: ${best}`);
  assert(
    story.every(({ t, seen }) => t > 5 || seen === 0),
    'none while it rains under heavy cloud',
  );
  assert(
    bow.every(({ overcast }) => overcast < 0.41),
    'the clouds part first',
  );
  assert(
    bow.every(({ sun }) => sun.distanceTo(bow[0].sun) < 1e-9),
    'it stands still',
  );
  // Once at its best it only gets fainter, over many seconds, to nothing.
  const after = story.slice(story.findLastIndex(({ seen }) => seen === best));
  assert(after.every(({ seen }, n) => !n || seen <= after[n - 1].seen));
  assert.equal(story.at(-1).seen, 0);
  const faded = after.find(({ seen }) => seen < 0.02).t - after[0].t;
  assert(faded > 10 && top > 0, 'it does not vanish at once');
  console.log(`${kind} at ${hour}: from ${bow[0].t.toFixed(0)} s to ${bow.at(-1).t.toFixed(0)} s after the rain`);
}
// Clouds that stay let no sun through. At noon the bow would lie below the sea.
assert(watch('rain', 'cloudy', 16).every(({ seen }) => seen === 0));
assert(watch('rain', 'clear', 11.5).every(({ seen }) => seen === 0));
// Sunshine and rain together: a bow, a pause, and another one. None of them moves while it is there.
const shower = watch('sunshower', 'sunshower', 8, 150),
  starts = shower.filter(({ level }, n) => n && level > 0 && shower[n - 1].level === 0).length;
assert(starts >= 2 && starts <= 4, String(starts));
assert(Math.max(...shower.map(({ level }) => level)) === 1);
assert(shower.some(({ seen }) => seen > 0.8));
for (const [n, { seen, sun }] of shower.entries())
  if (n && seen > 0.02 && shower[n - 1].seen > 0.02) assert(sun.equals(shower[n - 1].sun), 'it stands still');
console.log('Rainbows passed.');
