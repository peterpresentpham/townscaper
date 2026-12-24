import assert from 'node:assert/strict';
import { DAY_LENGTH } from '../../src/environment/daylight.ts';
import { MAP_SIZE } from '../../src/core/config.ts';
import { S } from '../../src/core/grid.ts';
import {
  ARRIVALS,
  DOORS,
  EVERY,
  NOTICE,
  ROUND,
  TRIP,
  calmAt,
  createTimetable,
  doorsAt,
  placeAt,
  speedAt,
  stirAt,
} from '../../src/railway/timetable.ts';
import { TRACK_REACH, alongAt, spotAt } from '../../src/railway/track.ts';

// The train moves without a jolt, stands still at the station, and starts and ends far out in the haze.
const step = 1 / 60;
for (let t = -TRIP; t < TRIP; t += step) {
  const speed = (placeAt(t + step) - placeAt(t)) / step;
  assert(Math.abs(speed - speedAt(t + step / 2)) < 0.05, 'speed at ' + t);
  assert(Math.abs(speedAt(t + step) - speedAt(t)) < 0.05, 'jolt at ' + t);
}
assert.equal(placeAt(0), 0);
// The doors are shut whenever the train moves, and wide open in between.
for (let t = -TRIP; t < TRIP; t += step) if (speedAt(t) > 0) assert.equal(doorsAt(t), 0, 'doors at ' + t);
assert.equal(doorsAt(DOORS.opens + DOORS.takes), 1);
assert.equal(doorsAt(DOORS.closes), 1);
// The water still moves when the train has just stopped, and is calm before it leaves.
assert(stirAt(-4) > 0.02 && stirAt(4) === 0 && stirAt(TRIP) > 0.99);
// No wake is left to be cut off when the train is taken away.
assert(calmAt(TRIP) === 0 && calmAt(-TRIP) === 0 && calmAt(0) === 1 && calmAt(TRIP - 0.1) < 0.01);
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

// One trip every few days, by night and in the morning in turn, however the frames fall. None when time stands still.
for (const frame of [1 / 60, 0.7]) {
  const table = createTimetable(),
    /** Day and hour at which each train came out of the haze. */
    trips = [];
  let was = false,
    told = 0;
  for (let t = 0; t < DAY_LENGTH * ROUND * 2; t += frame) {
    const now = t / DAY_LENGTH + 8 / 24;
    table.update(frame, (now % 1) * 24);
    if (table.soon) told += frame;
    const runs = table.trip !== null;
    if (runs && !was) {
      trips.push(now);
      assert(table.trip < -TRIP + 1, 'comes out of the haze');
      assert(Math.abs(told - NOTICE) < 1.5, 'announced ' + told + ' seconds before');
      told = 0;
    }
    was = runs;
  }
  assert.equal(trips.length, 4);
  trips.forEach((at, n) => {
    assert.equal(Math.floor(at), n * EVERY, 'every third day');
    const arrives = (at % 1) * 24 + (TRIP * 24) / DAY_LENGTH;
    assert(Math.abs(arrives - ARRIVALS[n % ARRIVALS.length]) < 0.1, 'day and night in turn');
  });
}
// A reload goes on with the same round, and nonsense in the store does no harm.
assert.equal(createTimetable(4).day, 4);
for (const bad of [NaN, -1, 1.5, ROUND]) assert.equal(createTimetable(bad).day, 0);
// Days spent in another tab count.
const away = createTimetable(1);
away.update(0, 12);
away.update(DAY_LENGTH * 2, 12);
assert.equal(away.day, 3);
const still = createTimetable();
for (let i = 0; i < 1000; i++) still.update(1, null);
assert.equal(still.trip, null);
still.call();
assert.equal(still.trip, -TRIP);
console.log('Railway line and timetable passed.');
