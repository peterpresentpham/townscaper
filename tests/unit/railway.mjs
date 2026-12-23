import assert from 'node:assert/strict';
import { DAY_LENGTH } from '../../src/environment/daylight.ts';
import { MAP_SIZE } from '../../src/core/config.ts';
import { S } from '../../src/core/grid.ts';
import { ARRIVALS, TRIP, createTimetable, placeAt, speedAt, stirAt } from '../../src/railway/timetable.ts';
import { TRACK_REACH, alongAt, spotAt } from '../../src/railway/track.ts';

// The train moves without a jolt, stands still at the station, and starts and ends far out in the haze.
const step = 1 / 60;
for (let t = -TRIP; t < TRIP; t += step) {
  const speed = (placeAt(t + step) - placeAt(t)) / step;
  assert(Math.abs(speed - speedAt(t + step / 2)) < 0.05, 'speed at ' + t);
  assert(Math.abs(speedAt(t + step) - speedAt(t)) < 0.05, 'jolt at ' + t);
}
assert.equal(placeAt(0), 0);
// The water still moves when the train has just stopped, and is calm before it leaves.
assert(stirAt(-4) > 0.02 && stirAt(4) === 0 && stirAt(TRIP) > 0.99);
const half = 14;
for (const end of [placeAt(-TRIP) + half, placeAt(TRIP) - half]) {
  const { x, z } = spotAt(end);
  assert(Math.hypot(x, z) > 215 && Math.abs(end) + 2 * half <= TRACK_REACH + 1);
}
// The line stays off the map and has no gaps or kinks.
for (let s = -TRACK_REACH; s < TRACK_REACH; s++) {
  const a = spotAt(s),
    b = spotAt(s + 1);
  assert(a.z < (-MAP_SIZE * S) / 2 - 10);
  assert(Math.abs(alongAt(a.x, a.z) - s) < 1e-6, 'way along the line at ' + s);
  assert(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 1) < 0.01 && Math.abs(a.turn - b.turn) < 0.01);
}

// Two trips in a day, however the frames fall. None when the time of day stands still.
for (const frame of [1 / 60, 0.7]) {
  const table = createTimetable();
  let trips = 0,
    was = false;
  for (let t = 0; t < DAY_LENGTH * 3; t += frame) {
    table.update(frame, ((t / DAY_LENGTH) * 24 + 1) % 24);
    const runs = table.trip !== null;
    if (runs && !was) {
      trips++;
      assert(table.trip < -TRIP + 1, 'comes out of the haze');
    }
    was = runs;
  }
  assert.equal(trips, 3 * ARRIVALS.length);
}
const still = createTimetable();
for (let i = 0; i < 1000; i++) still.update(1, null);
assert.equal(still.trip, null);
still.call();
assert.equal(still.trip, -TRIP);
console.log('Railway line and timetable passed.');
