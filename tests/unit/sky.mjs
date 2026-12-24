import assert from 'node:assert/strict';
import { createDaylight, daylightAt, DAY_LENGTH } from '../../src/environment/daylight.ts';
import { createForecast, dayAfter, eveningOf, plan } from '../../src/environment/forecast.ts';
import { CLOUD_RATE, createWeather, KINDS } from '../../src/environment/weather.ts';

// A whole day passes without a visible jump in the light.
const frame = 24 / DAY_LENGTH / 60;
let before = daylightAt(0);
for (let hour = frame; hour < 24; hour += frame) {
  const now = daylightAt(hour);
  for (const key of ['night', 'dusk', 'strength']) assert(Math.abs(now[key] - before[key]) < 0.02, key + ' at ' + hour);
  // The light may only change sides while it is out.
  if (now.light.angleTo(before.light) > 0.02) assert(before.strength < 0.02 && now.strength < 0.02);
  assert(now.light.y > 0.3);
  before = now;
}
assert(daylightAt(12).night === 0 && daylightAt(0).night === 1 && daylightAt(17.8).dusk > 0.9);

const clock = createDaylight('auto', 8);
for (let i = 0; i < DAY_LENGTH * 60; i++) clock.update(1 / 60, 1 / 60);
assert(Math.abs(clock.hour - 8) < 0.01, 'one day takes DAY_LENGTH seconds');
clock.update(1 / 60, DAY_LENGTH / 2);
assert(Math.abs(clock.hour - 20) < 0.01, 'time spent in another tab counts');
clock.choose('night');
for (let i = 0; i < 120; i++) clock.update(1 / 60, 1 / 60);
assert.equal(clock.now.night, 1);

// The same dice every time, so that the checks below never depend on luck.
let state = 11;
const chance = () => (state = (state * 48271) % 2147483647) / 2147483647;
Math.random = chance;

// Many days: mostly clear, never rain and snow on the same day or on two days in a row.
const DAYS = 40000,
  hours = Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, 0]));
let day = 'dry',
  clearDays = 0,
  fell = '';
const nights = { aurora: 0, meteors: 0 };
for (let n = 0; n < DAYS; n++) {
  day = dayAfter(day, chance);
  const spells = plan(day, chance);
  let end = 0;
  for (const { kind, from, to } of spells) {
    assert(from >= end - 1e-9 && to > from && to <= 24, kind + ' from ' + from + ' to ' + to);
    end = to;
    hours[kind] += to - from;
    if (kind === 'fog') assert(from >= 1.5 && to >= 7.5 && to <= 9, 'fog belongs to the morning');
    if (kind === 'storm') assert(from >= 15, 'thunder belongs to the evening');
  }
  for (const { kind, from, to } of spells) if (kind === 'sunshower') assert(from >= 7 && to <= 17.5);
  const night = eveningOf(day, spells, chance);
  if (night) nights[night]++;
  if (night) assert(spells.every((spell) => spell.to < 19));
  const kinds = spells.map((spell) => spell.kind),
    falls = kinds.includes('snow') ? 'snow' : kinds.some((k) => k === 'rain' || k === 'sunshower') ? 'rain' : '';
  assert(!(kinds.includes('snow') && kinds.includes('rain')));
  assert(!falls || !fell || falls === fell, 'rain next to snow');
  fell = falls;
  if (!spells.length) clearDays++;
}
const share = (...kinds) => kinds.reduce((sum, kind) => sum + hours[kind], 0) / DAYS / 24;
const shares = Object.keys(KINDS).map((kind) => kind + ' ' + (100 * share(kind)).toFixed(1) + '%');
assert(share('cloudy', 'rain', 'sunshower', 'storm', 'fog', 'snow') < 0.15, shares.join());
assert(nights.meteors / DAYS > 0.03 && nights.meteors / DAYS < 0.06 && nights.aurora / DAYS < 0.03);
assert(share('cloudy') < 0.05 && share('rain', 'sunshower', 'storm') > 0.04 && share('snow') < 0.02, shares.join());
assert(clearDays / DAYS > 0.38 && clearDays / DAYS < 0.48);

// The weather follows such days: every kind turns up, clouds come first and flashes stay far apart.
let flashes = 0;
const weather = createWeather('auto', () => flashes++, 8);
const seen = new Set();
let stormy = 0,
  changes = 0,
  kind = weather.kind,
  /** While a shower in sunshine falls, down to its last drops. */
  sunny = false,
  overcast = weather.now.overcast;
const STEP = 0.1,
  WATCHED = 90;
for (let i = 0; i < (WATCHED * DAY_LENGTH) / STEP; i++) {
  weather.update(STEP);
  const now = weather.now;
  seen.add(weather.kind);
  if (weather.kind !== kind) changes++;
  kind = weather.kind;
  assert(Math.abs(now.overcast - overcast) <= STEP * CLOUD_RATE + 1e-9, 'clouds gather slowly');
  overcast = now.overcast;
  for (const [key, level] of Object.entries(now)) assert(level >= 0 && level <= 1, key);
  if (weather.kind === 'sunshower') sunny = true;
  else if (now.rain < 0.05) sunny = false;
  if (sunny) assert(now.overcast < 0.4, 'the sun shines through');
  else if (now.rain > 0.3 || now.snow > 0.2) assert(now.overcast > 0.4);
  if (now.storm > 0.7) stormy += STEP;
}
assert.equal(seen.size, Object.keys(KINDS).length);
assert(changes / WATCHED < 3, 'the weather changes too often');
assert(flashes <= stormy / 7 + 1);
// A reload brings back the same day with the same weather, and nonsense in the store does no harm.
const first = createForecast(chance);
for (let n = 0; n < 300; n++) {
  first.turn(1);
  const again = createForecast(chance, first.code);
  assert.equal(again.code, first.code);
  for (let hour = 0; hour < 24; hour += 0.25) assert.equal(again.at(hour), first.at(hour));
}
for (const bad of ['', 'wet', 'wet:', 'wet:x', 'toString:1', 'dry:-1', '{}'])
  assert.match(createForecast(chance, bad).code, /^(dry|wet|cold):\d+$/);
// A chosen weather stays, whatever the forecast says.
weather.choose('snow');
for (let i = 0; i < 48; i++) weather.update(1, false, DAY_LENGTH / 24);
assert(weather.kind === 'snow' && weather.now.snow === 1);
console.log(
  'Clear ' + (100 - 100 * share('cloudy', 'rain', 'sunshower', 'storm', 'fog', 'snow')).toFixed(1) + '%,',
  shares.slice(1).join(', '),
);
console.log('Day cycle and weather passed.');
