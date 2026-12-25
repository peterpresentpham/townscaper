import { DAY_LENGTH } from './daylight.ts';
import { createForecast, type NightEvent } from './forecast.ts';
import type { Flash } from './lightningShape.ts';
import { createRainbow } from './rainbow.ts';

/** What the sky is doing right now. Every level runs from 0 to 1 and changes gradually. */
export interface Weather {
  overcast: number;
  /** The overcast level the sky is heading for. */
  coming: number;
  rain: number;
  snow: number;
  mist: number;
  storm: number;
  /** Wet streets and settled snow outlast the shower that caused them. */
  wet: number;
  frost: number;
  /** Brightness of a lightning flash. */
  flash: number;
  rainbow: number;
  /** Rare events of the night. */
  meteors: number;
  aurora: number;
}
export type Sky = Pick<Weather, 'overcast' | 'rain' | 'snow' | 'mist' | 'storm'>;

export const KINDS = {
  clear: { sky: {} },
  cloudy: { sky: { overcast: 0.75 } },
  rain: { sky: { overcast: 0.95, rain: 0.55, mist: 0.15 } },
  /** Rain out of a few clouds, with the sun still shining. */
  sunshower: { sky: { overcast: 0.2, rain: 0.42 } },
  storm: { sky: { overcast: 1, rain: 1, mist: 0.2, storm: 1 } },
  fog: { sky: { overcast: 0.5, mist: 1 } },
  snow: { sky: { overcast: 0.8, snow: 1, mist: 0.2 } },
} satisfies Record<string, { sky: Partial<Sky> }>;
export type WeatherKind = keyof typeof KINDS;
export type WeatherChoice = WeatherKind | 'auto';
export const CHOICES = ['auto', ...Object.keys(KINDS)] as WeatherChoice[];

/** On days shorter than ten minutes the sky changes faster, or the rain would be over before its clouds are there. */
const HURRY = Math.max(1, 600 / DAY_LENGTH);
/** Change per second of the sky, and of water and snow building up and going away. */
const SKY_RATE = 0.16 * HURRY;
/** Clouds gather far more slowly than rain sets in, so that they are seen to grow instead of popping up. */
export const CLOUD_RATE = 0.035 * HURRY;
/** Morning fog comes and goes by itself over an hour or so of the game. */
const FOG_RATE = 0.03 * HURRY;
const WET_RATE = 0.12,
  DRY_RATE = 0.03;
const SNOW_RATE = 0.045,
  MELT_RATE = 0.05,
  WASH_RATE = 0.12;
/** Northern lights and meteor showers build up over some twenty seconds. */
const EVENT_RATE = 0.05 * HURRY;
/** Quiet time between flashes. Kept long: quick flashes are unsafe for some players. */
const FLASH_GAP: [number, number] = [7, 15];
/** Share of the flashes that show veins below the clouds, and of those that strike the sea. A storm has about five. */
const VEINS = 0.3,
  BOLT = 0.04;

// eslint-disable-next-line no-restricted-properties -- passing weather never shapes the town
const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);
const near = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

/**
 * On `auto` the weather follows the forecast, which starts at `hour` of its first day. With `saved`, a `day` from
 * an earlier visit, that day goes on.
 */
export function createWeather(choice: WeatherChoice, thunder: (flash: Flash) => void, hour = 8, saved = '') {
  const now: Weather = {
    overcast: 0,
    coming: 0,
    rain: 0,
    snow: 0,
    mist: 0,
    storm: 0,
    wet: 0,
    frost: 0,
    flash: 0,
    rainbow: 0,
    meteors: 0,
    aurora: 0,
  };
  // eslint-disable-next-line no-restricted-properties -- passing weather never shapes the town
  const forecast = createForecast(() => Math.random(), saved);
  /** An event that test pages keep on showing. */
  let shown: NightEvent | undefined;
  /** The only flash that test pages want. */
  let wanted: Flash | undefined;
  let kind: WeatherKind = choice === 'auto' ? forecast.at(hour) : choice;
  let sinceFlash = Infinity,
    nextFlash = between(FLASH_GAP);
  const rainbow = createRainbow(HURRY);

  function turn(next: WeatherKind) {
    kind = next;
  }
  /** Moves the clock on by `passed` seconds, or to `time` where the game knows the hour. */
  function follow(passed: number, time: number | null) {
    const before = hour;
    hour = time ?? (hour + (passed * 24) / DAY_LENGTH) % 24;
    // Whole days go by while the page is hidden.
    forecast.turn(Math.max(Number(hour < before), Math.floor(passed / DAY_LENGTH)));
  }
  function anyFlash(): Flash {
    const roll = between([0, 1]);
    return roll < BOLT ? 'bolt' : roll < BOLT + VEINS ? 'veins' : 'sheet';
  }
  const goal = (key: keyof Sky) => (KINDS[kind].sky as Partial<Sky>)[key] ?? 0;

  return {
    now,
    get kind() {
      return kind;
    },
    get choice() {
      return choice;
    },
    /** Today's forecast, short enough to save. */
    get day() {
      return forecast.code;
    },
    /** What an hour of today will bring, as far as it is decided. */
    at(time: number) {
      return { kind: choice === 'auto' ? forecast.at(time) : kind, event: shown ?? forecast.tonight(time) };
    },
    choose(next: WeatherChoice) {
      choice = next;
      if (next !== 'auto') turn(next);
    },
    /** For test pages: this event for as long as it is night, or what the forecast says. */
    show(event?: NightEvent) {
      shown = event;
    },
    /** For test pages: every flash is of this kind, and the first comes soon. */
    flashOnly(flash?: Flash) {
      wanted = flash;
      if (flash) nextFlash = 1.5;
    },
    /**
     * With `instant`, the chosen weather is shown at once, including wet streets and settled snow. `passed` also
     * counts the time the page was hidden. `time` is the hour of the day, or null while that stands still.
     */
    update(dt: number, instant = false, passed = dt, time: number | null = null) {
      follow(passed, time);
      if (choice === 'auto' && forecast.at(hour) !== kind) turn(forecast.at(hour));
      const by = instant ? 1 : dt * SKY_RATE;
      const falling = !instant && Math.max(now.rain, now.snow) > 0.1;
      now.coming = Math.max(goal('overcast'), falling ? Math.min(0.7, now.overcast) : 0);
      now.overcast = near(now.overcast, now.coming, instant ? 1 : dt * CLOUD_RATE);
      now.mist = near(now.mist, goal('mist'), choice === 'auto' && !instant ? dt * FOG_RATE : by);
      // Clouds gather before anything falls, and the shower ends before they part.
      const ready = now.overcast > Math.min(0.6, 0.8 * goal('overcast'));
      now.rain = near(now.rain, ready ? goal('rain') : 0, by);
      now.snow = near(now.snow, ready ? goal('snow') : 0, by);
      now.storm = near(now.storm, ready ? goal('storm') : 0, by);
      if (instant) {
        now.wet = Math.min(1, now.rain * 2);
        now.frost = now.snow;
      } else {
        now.wet = near(now.wet, Math.min(1, now.rain * 2), dt * (now.rain > 0.1 ? WET_RATE : DRY_RATE));
        const melt = now.rain > 0.1 ? WASH_RATE : MELT_RATE;
        now.frost = near(now.frost, now.snow > 0.2 ? 1 : 0, dt * (now.snow > 0.2 ? SNOW_RATE : melt));
      }

      now.rainbow = rainbow(dt, now);

      const event = shown ?? forecast.tonight(hour);
      for (const key of ['meteors', 'aurora'] as const)
        now[key] = near(now[key], Number(event === key), instant ? 1 : dt * EVENT_RATE);

      sinceFlash += dt;
      if (now.storm > 0.7 && (nextFlash -= dt) <= 0) {
        sinceFlash = 0;
        nextFlash = between(FLASH_GAP);
        thunder(wanted ?? anyFlash());
      }
      now.flash = instant ? 0 : Math.exp(-sinceFlash * 5) * now.storm;
    },
  };
}
