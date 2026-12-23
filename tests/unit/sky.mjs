import assert from 'node:assert/strict';
import { createDaylight, daylightAt, DAY_LENGTH } from '../../src/environment/daylight.ts';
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

// Two hours of changing weather: every kind turns up, clouds come first and flashes stay far apart.
let flashes = 0;
const weather = createWeather('auto', () => flashes++);
const seen = new Set();
let stormy = 0;
let overcast = weather.now.overcast;
for (let i = 0; i < 7200 * 20; i++) {
  weather.update(0.05);
  const now = weather.now;
  seen.add(weather.kind);
  assert(Math.abs(now.overcast - overcast) <= 0.05 * CLOUD_RATE + 1e-9, 'clouds gather slowly');
  overcast = now.overcast;
  for (const [key, level] of Object.entries(now)) assert(level >= 0 && level <= 1, key);
  if (now.rain > 0.2 || now.snow > 0.2) assert(now.overcast > 0.4);
  if (now.storm > 0.7) stormy += 0.05;
}
assert.equal(seen.size, Object.keys(KINDS).length);
assert(flashes <= stormy / 7 + 1);
console.log('Day cycle and weather passed.');
