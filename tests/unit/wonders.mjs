// Rare sights are told of in time, once each, and never when they do not come.
import assert from 'node:assert/strict';
import { DAY_LENGTH, height } from '../../src/environment/daylight.ts';
import { createWeather } from '../../src/environment/weather.ts';
import { createHerald, LEAD, WONDERS, wondersOf } from '../../src/environment/wonders.ts';

let state = 5;
Math.random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const sun = (hour) => Math.sin((height(hour) * Math.PI) / 180);
const DAYS = 400,
  STEP = 0.25;
const weather = createWeather('auto', () => {}, 8),
  herald = createHerald();
const count = () => Object.fromEntries(WONDERS.map((what) => [what, 0]));
const soon = count(),
  seen = count(),
  came = count();
let hour = 8,
  told = '',
  level = 0,
  before = {};
for (let i = 0; i < (DAYS * DAY_LENGTH) / STEP; i++) {
  hour = (hour + (STEP * 24) / DAY_LENGTH) % 24;
  weather.update(STEP, false, STEP, hour);
  // Every night is one of the Milky Way.
  const dark = hour > 18 || hour < 6;
  level = Math.max(0, Math.min(1, level + (dark ? 0.03 : -0.1) * STEP));
  const list = wondersOf({
    hour,
    at: weather.at,
    auto: true,
    now: weather.now,
    sun,
    galaxy: { tonight: dark, level },
  });
  for (const what of ['aurora', 'meteors', 'snow', 'storm']) {
    const on = weather.now[what] > 0.6;
    if (on && !before[what]) came[what]++;
    before[what] = on || (before[what] && weather.now[what] > 0);
  }
  const news = herald.update(STEP, list),
    now = news ? news.what + news.here : '';
  if (news && now !== told) (news.here ? seen : soon)[news.what]++;
  if (news?.what === 'rainbow' && news.here) assert(sun(hour) > 0 && sun(hour) < 0.6, 'a rainbow needs a low sun');
  told = now;
}
for (const what of ['aurora', 'meteors', 'snow', 'storm']) {
  assert(came[what] > 0, what + ' never came');
  // Each is told of before it comes, and nothing is announced that does not come.
  assert(Math.abs(soon[what] - came[what]) <= 1, `${what}: told ${soon[what]} times, came ${came[what]} times`);
  assert(Math.abs(seen[what] - came[what]) <= 1, `${what}: shown ${seen[what]} times, came ${came[what]} times`);
}
assert(soon.rainbow > 0 && seen.rainbow > 0 && soon.galaxy > DAYS / 3);

// Closing the news silences this wonder until it has gone, and only this one.
const own = createHerald(),
  aurora = { what: 'aurora', here: false },
  snow = { what: 'snow', here: false };
assert.equal(own.update(1, [aurora, snow]).what, 'aurora');
own.dismiss();
assert.equal(own.update(1, [aurora, snow]).what, 'snow');
assert.equal(own.update(1, [aurora]), undefined);
own.update(1, []);
assert.equal(own.update(1, [aurora]).what, 'aurora');
// Weather chosen by hand is no news.
weather.choose('storm');
const chosen = { hour: 12, at: weather.at, auto: false, now: weather.now, sun, galaxy: { tonight: false, level: 0 } };
assert.deepEqual(wondersOf(chosen), []);
assert(LEAD > 0 && LEAD <= 1);
console.log('Told of before they came:', JSON.stringify(soon), 'and seen:', JSON.stringify(seen), 'in', DAYS, 'days');
