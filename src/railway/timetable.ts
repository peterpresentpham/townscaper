import { DAY_LENGTH } from '../environment/daylight.ts';

/** Days from one train to the next. */
export const EVERY = 3;
/**
 * Hours at which the trains stop at the station, one after the other: the first by night, the next in the
 * morning sun, and so on. The first comes on the evening of the first visit, so everybody gets to see one.
 */
export const ARRIVALS = [21, 9];
/** Days after which it all begins again. */
export const ROUND = EVERY * ARRIVALS.length;
/** When the train of this day arrives, if there is one. */
export const arrivalOn = (day: number): number | undefined => (day % EVERY ? undefined : ARRIVALS[day / EVERY]);
/** Speed on the open line, in units a second. */
export const SPEED = 9.5;
/** Seconds it takes to stop, and again to get going. */
const BRAKING = 9;
/** Seconds it waits at the station. */
export const WAIT = 9;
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

/**
 * The doors at the platform, in seconds around the middle of the stop: when they start to open and to close, and how
 * long either takes. They only move while the train stands still.
 */
export const DOORS = { opens: -4.1, closes: 2.2, takes: 1.2 };
/** How far these doors are open, from 0 to 1. */
export function doorsAt(t: number) {
  const { opens, closes, takes } = DOORS,
    u = Math.min(1, Math.max(0, Math.min(t - opens, closes + takes - t) / takes));
  return u * u * (3 - 2 * u);
}

/** How stirred up the water is, from 0 to 1. It takes a few seconds to calm down after the train stops. */
export function stirAt(t: number) {
  let sum = 0;
  for (let n = 0; n < 6; n++) sum += speedAt(t - n * 0.8);
  return sum / 6 / SPEED;
}

/** Seconds in which the last of the wake dies down once the train is out of sight. */
const CALMING = 7;
/** 1 during a trip, and 0 at both its ends, so that no wake is cut off when the train is taken away. */
export function calmAt(t: number) {
  const u = Math.min(1, Math.max(0, TRIP - Math.abs(t)) / CALMING);
  return u * u * (3 - 2 * u);
}

/** Seconds the water around the station takes to settle. */
const SETTLES = 5;
/** Rings that run out from the station when the train has braked: how strong they are. */
export function lullAt(t: number) {
  const since = t + WAIT / 2,
    u = Math.min(1, Math.max(0, (since + 4) / 4));
  return u * u * (3 - 2 * u) * Math.exp(-Math.max(0, since) / SETTLES);
}

/** On very short days the train hurries, so one trip always ends before the next begins. */
const PACE = Math.max(1, (TRIP * 2) / (DAY_LENGTH * 0.4));
const secondsFrom = (arrival: number, hour: number) =>
  ((((((hour - arrival) % 24) + 36) % 24) - 12) / 24) * DAY_LENGTH * PACE;
/** Real seconds before a trip at which it is announced. */
export const NOTICE = 25;
/** Seconds of the trip between which somebody can sit in the train and look out: while it is out of the haze. */
export const RIDE = { from: -20, to: 20 };
const running = (t: number) => Math.abs(t) < TRIP;

/**
 * Keeps the time of the running trip, or null while the line is empty. `day` counts the days of the round, and
 * comes from an earlier visit.
 */
export function createTimetable(day = 0) {
  if (!Number.isInteger(day) || day < 0 || day >= ROUND) day = 0;
  let trip: number | null = null,
    before = NaN,
    soon = false;
  return {
    get trip() {
      return trip;
    },
    /** A train is about to come out of the haze. */
    get soon() {
      return soon;
    },
    /** The day of the round, to go on from at the next visit. */
    get day() {
      return day;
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
      // Whole days go by while the page is hidden.
      if (hour !== null) day = (day + Math.max(Number(hour < before), Math.floor(passed / DAY_LENGTH))) % ROUND;
      const arrival = hour === null ? undefined : arrivalOn(day);
      soon = false;
      if (trip !== null) {
        trip += passed * PACE;
        if (!running(trip)) trip = null;
      } else if (hour !== null && arrival !== undefined) {
        const t = secondsFrom(arrival, hour);
        // A game opened in the middle of a trip shows it. Later a train may only come out of the haze.
        const due = Number.isNaN(before) || secondsFrom(arrival, before) <= -TRIP;
        if (running(t) && due) trip = t;
        soon = t <= -TRIP && t > -TRIP - NOTICE * PACE;
      }
      before = hour ?? NaN;
    },
  };
}
