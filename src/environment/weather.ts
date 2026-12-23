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
}
export type Sky = Pick<Weather, 'overcast' | 'rain' | 'snow' | 'mist' | 'storm'>;
interface Kind {
  sky: Partial<Sky>;
  /** Chance of being picked next, and how long it stays, in seconds. */
  odds: number;
  stay: [number, number];
}

export const KINDS = {
  clear: { sky: {}, odds: 5, stay: [90, 160] },
  cloudy: { sky: { overcast: 0.75 }, odds: 2, stay: [55, 85] },
  rain: { sky: { overcast: 0.95, rain: 0.55, mist: 0.15 }, odds: 2, stay: [55, 85] },
  storm: { sky: { overcast: 1, rain: 1, mist: 0.2, storm: 1 }, odds: 1, stay: [55, 75] },
  fog: { sky: { overcast: 0.5, mist: 1 }, odds: 1, stay: [45, 65] },
  snow: { sky: { overcast: 0.8, snow: 1, mist: 0.2 }, odds: 1, stay: [70, 100] },
} satisfies Record<string, Kind>;
export type WeatherKind = keyof typeof KINDS;
export type WeatherChoice = WeatherKind | 'auto';
export const CHOICES = ['auto', ...Object.keys(KINDS)] as WeatherChoice[];

/** Change per second of the sky, and of water and snow building up and going away. */
const SKY_RATE = 0.16;
/** Clouds gather more slowly than rain sets in. */
export const CLOUD_RATE = 0.06;
const WET_RATE = 0.12,
  DRY_RATE = 0.03;
const SNOW_RATE = 0.045,
  MELT_RATE = 0.05,
  WASH_RATE = 0.12;
const RAINBOW_STAY = 35;
/** Quiet time between flashes. Kept long: quick flashes are unsafe for some players. */
const FLASH_GAP: [number, number] = [7, 15];

// eslint-disable-next-line no-restricted-properties -- passing weather never shapes the town
const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);
const near = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

export function createWeather(choice: WeatherChoice, thunder: () => void) {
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
  };
  let kind: WeatherKind = choice === 'auto' ? 'clear' : choice;
  let left = between(KINDS.clear.stay) / 2;
  let sinceFlash = Infinity,
    nextFlash = between(FLASH_GAP),
    rainbowLeft = 0;

  function turn(next: WeatherKind) {
    if (now.rain > 0.3 && (next === 'clear' || next === 'cloudy')) rainbowLeft = RAINBOW_STAY;
    kind = next;
    left = between(KINDS[kind].stay as [number, number]);
  }
  function pickNext() {
    const others = (Object.keys(KINDS) as WeatherKind[]).filter((k) => k !== kind);
    // eslint-disable-next-line no-restricted-properties -- passing weather never shapes the town
    let roll = Math.random() * others.reduce((sum, k) => sum + KINDS[k].odds, 0);
    return others.find((k) => (roll -= KINDS[k].odds) < 0) ?? 'clear';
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
    choose(next: WeatherChoice) {
      choice = next;
      if (next !== 'auto') turn(next);
    },
    /** With `instant`, the chosen weather is shown at once, including wet streets and settled snow. */
    update(dt: number, instant = false) {
      if (choice === 'auto' && (left -= dt) <= 0) turn(pickNext());
      const by = instant ? 1 : dt * SKY_RATE;
      const falling = !instant && Math.max(now.rain, now.snow) > 0.1;
      now.coming = Math.max(goal('overcast'), falling ? 0.7 : 0);
      now.overcast = near(now.overcast, now.coming, instant ? 1 : dt * CLOUD_RATE);
      now.mist = near(now.mist, goal('mist'), by);
      // Clouds gather before anything falls, and the shower ends before they part.
      const ready = now.overcast > 0.6;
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

      rainbowLeft = Math.max(0, rainbowLeft - dt);
      const bow = rainbowLeft > 8 ? 1 - now.overcast * 0.6 : 0;
      now.rainbow = near(now.rainbow, bow, dt * 0.15);

      sinceFlash += dt;
      if (now.storm > 0.7 && (nextFlash -= dt) <= 0) {
        sinceFlash = 0;
        nextFlash = between(FLASH_GAP);
        thunder();
      }
      now.flash = instant ? 0 : Math.exp(-sinceFlash * 5) * now.storm;
    },
  };
}
