import assert from 'node:assert/strict';
import { blow, gustAt, wind } from '../../src/environment/wind.ts';
import { RIDE, TRIP, lullAt } from '../../src/railway/timetable.ts';

// The wind picks up in a storm, but neither its force nor its clock ever jumps.
const calm = { rain: 0, snow: 0, storm: 0, mist: 0 },
  storm = { ...calm, rain: 1, storm: 1 };
let seconds = 0,
  { z: force, w: clock } = wind.value;
const run = (weather, long) => {
  for (const end = seconds + long; seconds < end;) {
    blow((seconds += 1 / 60), 0.4, weather);
    const now = wind.value;
    assert(Math.abs(now.z - force) < 0.02 && now.w > clock && now.w - clock < 0.05);
    ({ z: force, w: clock } = now);
    const gust = gustAt(seconds, -3 * seconds);
    assert(gust >= 0 && gust <= 1);
  }
  return force;
};
const quiet = run(calm, 20),
  wild = run(storm, 20);
assert(quiet < 0.3 && wild > 0.8 && wild <= 1);
// Motion off: the time stands still, and so does everything in the wind.
blow(seconds, 0.4, calm);
assert.deepEqual([wind.value.z, wind.value.w], [force, clock]);

// Rings round the station come up while the train brakes and are gone before it is.
assert(lullAt(-TRIP) === 0 && lullAt(-4) > 0.7 && lullAt(TRIP) < 0.01);
assert(RIDE.from > -TRIP && RIDE.to < TRIP);
