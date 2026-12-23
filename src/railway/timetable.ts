import { DAY_LENGTH } from '../environment/daylight.ts';

/** Hours at which the train stops at the station, in the low light of morning and of evening. */
export const ARRIVALS = [7, 18.25];
/** Speed on the open line, in units a second. */
export const SPEED = 9.5;
/** Seconds it takes to stop, and again to get going. */
const BRAKING = 9;
/** Seconds it waits at the station. */
const WAIT = 9;
/** Seconds from the station to where the haze has swallowed the whole train. */
const REACH = 32;
/** A trip runs from -TRIP to TRIP seconds around the middle of the stop. */
export const TRIP = WAIT / 2 + REACH;

/** How far past the station the train is, `t` seconds after the middle of its stop. */
export function placeAt(t: number) {
  const moving = Math.max(0, Math.abs(t) - WAIT / 2),
    u = Math.min(1, moving / BRAKING);
  // The speed follows a smooth step, so neither the brakes nor the start can be felt.
  const eased = SPEED * BRAKING * (u ** 3 - u ** 4 / 2);
  return Math.sign(t) * (eased + SPEED * Math.max(0, moving - BRAKING));
}
/** Units a second. */
export function speedAt(t: number) {
  const u = Math.min(1, Math.max(0, Math.abs(t) - WAIT / 2) / BRAKING);
  return SPEED * u * u * (3 - 2 * u);
}

/** How stirred up the water is, from 0 to 1. It takes a few seconds to calm down after the train stops. */
export function stirAt(t: number) {
  let sum = 0;
  for (let n = 0; n < 6; n++) sum += speedAt(t - n * 0.8);
  return sum / 6 / SPEED;
}

/** On very short days the train hurries, so one trip always ends before the next begins. */
const PACE = Math.max(1, (TRIP * 2) / (DAY_LENGTH * 0.4));
const secondsFrom = (arrival: number, hour: number) =>
  ((((((hour - arrival) % 24) + 36) % 24) - 12) / 24) * DAY_LENGTH * PACE;
const running = (t: number) => Math.abs(t) < TRIP;

/** Keeps the time of the running trip, or null while the line is empty. */
export function createTimetable() {
  let trip: number | null = null,
    before = NaN;
  return {
    get trip() {
      return trip;
    },
    /** Sends a train now, unless one is already on its way. */
    call() {
      trip ??= -TRIP;
    },
    /** For tests: puts the train at one moment of its trip. */
    set(t: number | null) {
      trip = t;
    },
    /** `hour` is null while the time of day stands still. `passed` counts real seconds. */
    update(passed: number, hour: number | null) {
      if (trip !== null) {
        trip += passed * PACE;
        if (!running(trip)) trip = null;
      } else if (hour !== null)
        for (const arrival of ARRIVALS) {
          const t = secondsFrom(arrival, hour);
          // A game opened in the middle of a trip shows it. Later a train may only come out of the haze.
          const due = Number.isNaN(before) || secondsFrom(arrival, before) <= -TRIP;
          if (running(t) && due) trip = t;
        }
      before = hour ?? NaN;
    },
  };
}
