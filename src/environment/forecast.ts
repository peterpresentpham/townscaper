import { hash } from '../core/grid.ts';
import type { WeatherKind } from './weather.ts';

/**
 * The weather of whole days. The numbers come from ten years of records of Venice, a town in the sea that
 * has rain, thunder, fog and snow. They are listed in docs/KY-THUAT.md, with what is different on purpose.
 */
export type Day = 'dry' | 'wet' | 'cold';
/** Some kind of weather between two hours of a day. Between spells the sky is clear. */
export interface Spell {
  kind: WeatherKind;
  from: number;
  to: number;
}

/** What a rare clear night may bring. */
export type NightEvent = 'meteors' | 'aurora';

/** Chances for the next day. Rain comes in runs of days. From wet to cold it takes a dry day in between. */
const NEXT: Record<Day, Record<Day, number>> = {
  dry: { dry: 0.78, wet: 0.18, cold: 0.04 },
  wet: { dry: 0.45, wet: 0.55, cold: 0 },
  cold: { dry: 0.65, wet: 0, cold: 0.35 },
};
/** Chances within a dry day, and of thunder within a wet one. */
const FOG = 0.17,
  CLOUDS = 0.2,
  THUNDER = 0.3,
  SUNSHOWER = 0.25;
/** Chances of a clear evening. Nobody measured these for a town like this: they are only meant to be rare. */
const METEORS = 0.05,
  AURORA = { usual: 0.02, cold: 0.1 };
/** Hours: the usual length of a spell, how much that varies, and its limits. */
type Length = [usual: number, spread: number, least: number, most: number];
const RAIN: Length = [4, 0.55, 3, 10],
  STORMY: Length = [5, 0.4, 4, 10],
  MIST: Length = [4, 0.3, 3, 6],
  SUNNY: Length = [3.5, 0.2, 3, 4],
  GREY: Length = [4, 0.4, 3, 8];
const SNOW = 6;
/** Hours of thunder in the middle of the rain, and when it may begin: late in the day. */
const THUNDER_STAY = 2,
  THUNDER_FROM = [15, 20];
/** Hours between which the morning sun starts to burn off the fog. It takes over an hour to go. */
const FOG_ENDS = [7.5, 9];
/** Hours of the day in which a shower can fall in sunshine. */
const SUNSHINE = [7, 17.5];
/** The evening, for the events of the night: from here to midnight. */
const EVENING = 19.5;
/** Hours in which clouds draw in before rain or snow. */
const LEAD = 1;

type Chance = () => number;
const between = (chance: Chance, a: number, b: number) => a + chance() * (b - a);
/** Most spells are short and a few are long, as in the records. */
function lasting(chance: Chance, [usual, spread, least, most]: Length) {
  const bell = Math.sqrt(-2 * Math.log(1 - chance())) * Math.cos(2 * Math.PI * chance());
  return Math.min(most, Math.max(least, usual * Math.exp(spread * bell)));
}

export function dayAfter(day: Day, chance: Chance): Day {
  let roll = chance();
  return (Object.keys(NEXT[day]) as Day[]).find((next) => (roll -= NEXT[day][next]) < 0) ?? 'dry';
}

/** Plans one day from midnight to midnight. There is at most one event a day. */
export function plan(day: Day, chance: Chance): Spell[] {
  /** Rain or snow that starts anywhere in the day, behind its clouds. */
  const falling = (kind: WeatherKind, long: number): Spell[] => {
    const from = between(chance, LEAD, 24 - long);
    return [
      { kind: 'cloudy', from: from - LEAD, to: from },
      { kind, from, to: from + long },
    ];
  };
  if (day === 'cold') return falling('snow', SNOW);
  if (day === 'wet') {
    const roll = chance();
    if (roll < SUNSHOWER) {
      const long = lasting(chance, SUNNY),
        from = between(chance, SUNSHINE[0], SUNSHINE[1] - long);
      return [{ kind: 'sunshower', from, to: from + long }];
    }
    if (roll >= SUNSHOWER + THUNDER) return falling('rain', lasting(chance, RAIN));
    const around = lasting(chance, STORMY) - THUNDER_STAY,
      thunder = between(chance, THUNDER_FROM[0], THUNDER_FROM[1]),
      from = thunder - around * between(chance, 0.3, 0.7),
      calm = thunder + THUNDER_STAY;
    return [
      { kind: 'cloudy', from: from - LEAD, to: from },
      { kind: 'rain', from, to: thunder },
      { kind: 'storm', from: thunder, to: calm },
      { kind: 'rain', from: calm, to: Math.min(24, from + around + THUNDER_STAY) },
    ];
  }
  const roll = chance();
  if (roll < FOG) {
    const to = between(chance, FOG_ENDS[0], FOG_ENDS[1]);
    return [{ kind: 'fog', from: to - lasting(chance, MIST), to }];
  }
  if (roll < FOG + CLOUDS) {
    const long = lasting(chance, GREY),
      from = between(chance, 0, 24 - long);
    return [{ kind: 'cloudy', from, to: from + long }];
  }
  return [];
}

/** The rare event of an evening, if there is one. It takes a clear sky. */
export function eveningOf(day: Day, spells: Spell[], chance: Chance): NightEvent | undefined {
  const roll = chance(),
    aurora = day === 'cold' ? AURORA.cold : AURORA.usual;
  if (spells.some(({ to }) => to > EVENING - 1)) return undefined;
  return roll < aurora ? 'aurora' : roll < aurora + METEORS ? 'meteors' : undefined;
}

/** Days before the first one, so that a visit may begin in the middle of any run of days. */
const EARLIER = 20;

/** One number decides everything that is left to chance in a day, so that is all there is to save. */
const MANY_SEEDS = 1e6;
const dice = (seed: number): Chance => {
  let throws = 0;
  return () => hash(seed, throws++);
};

/** The weather hour by hour. `saved` is the `code` of the day on which the last visit ended. */
export function createForecast(chance: Chance, saved = '') {
  let day: Day = 'dry',
    seed = 0,
    spells: Spell[] = [],
    event: NightEvent | undefined;
  const start = (next: Day, number: number) => {
    day = next;
    seed = number;
    const throws = dice(seed);
    spells = plan(day, throws);
    event = eveningOf(day, spells, throws);
  };
  const turn = (days: number) => {
    let next = day;
    for (let n = 0; n < days; n++) next = dayAfter(next, chance);
    if (days > 0) start(next, Math.floor(chance() * MANY_SEEDS));
  };
  const [was, number] = saved.split(':');
  if (Object.hasOwn(NEXT, was) && /^\d{1,6}$/.test(number)) start(was as Day, Number(number));
  else turn(EARLIER);
  return {
    /** Moves on to a later day. */
    turn,
    at: (hour: number): WeatherKind => spells.find(({ from, to }) => hour >= from && hour < to)?.kind ?? 'clear',
    tonight: (hour: number) => (hour >= EVENING ? event : undefined),
    /** Brings the same day back, with all its weather. */
    get code() {
      return day + ':' + seed;
    },
  };
}
