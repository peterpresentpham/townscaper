import { DAY_LENGTH } from './daylight.ts';
import type { NightEvent } from './forecast.ts';
import { LOW_SUN } from './rainbow.ts';
import type { Weather, WeatherKind } from './weather.ts';

/** Things worth looking up for. When several come at once, the first of these is told. */
export const WONDERS = ['aurora', 'meteors', 'rainbow', 'galaxy', 'snow', 'storm'] as const;
export type Wonder = (typeof WONDERS)[number];
export interface News {
  what: Wonder;
  /** It can be seen now, not only soon. */
  here: boolean;
}

/** Real seconds between the news and the wonder, and the same in hours of the game. */
const NOTICE = 25;
export const LEAD = Math.min(1, (NOTICE * 24) / DAY_LENGTH);
/** Seconds the news stays once the wonder is here, and the longest it waits for one that is late. */
const STAYS = 25,
  WAITS = 60;
/** How far a wonder has to have built up to count as here. */
const SEEN = { aurora: 0.3, meteors: 0.3, galaxy: 0.35, rainbow: 0.25, snow: 0.3, storm: 0.5 };

export interface Outlook {
  hour: number;
  /** The weather and the event of the night at an hour of today. */
  at: (hour: number) => { kind: WeatherKind; event?: NightEvent };
  /** Whether the weather follows the forecast. One chosen by hand surprises nobody. */
  auto: boolean;
  now: Weather;
  /** Height of the sun, from -1 to 1, at an hour. */
  sun: (hour: number) => number;
  /** Whether the Milky Way comes out tonight, and how bright it is. */
  galaxy: { tonight: boolean; level: number };
}

/** Everything that can be seen now or within the next hour of the game. */
export function wondersOf({ hour, at, auto, now, sun, galaxy }: Outlook): News[] {
  // What tomorrow brings is decided at midnight.
  const soon = Math.min(hour + LEAD, 23.99),
    today = at(hour),
    ahead = at(soon);
  const clear = today.kind === 'clear' && ahead.kind === 'clear';
  const wet = (kind: WeatherKind) => kind === 'rain' || kind === 'storm';
  const low = (h: number) => sun(h) > LOW_SUN[0] && sun(h) < LOW_SUN[1];
  const bow = (from: WeatherKind, to: WeatherKind, h: number) =>
    low(h) && (to === 'sunshower' || (wet(from) && (to === 'clear' || to === 'cloudy')));
  const expected: Record<Wonder, boolean> = {
    aurora: clear && (today.event === 'aurora' || ahead.event === 'aurora'),
    meteors: clear && (today.event === 'meteors' || ahead.event === 'meteors'),
    // Northern lights have the sky to themselves. After midnight the Milky Way is no longer news.
    galaxy: clear && galaxy.tonight && ahead.event !== 'aurora' && hour > 12,
    // The shower ends first. The bow follows once the clouds have parted.
    rainbow:
      auto &&
      (bow(today.kind, today.kind, hour) ||
        bow(today.kind, ahead.kind, soon) ||
        bow(at(Math.max(0, hour - LEAD)).kind, today.kind, hour)),
    snow: auto && (today.kind === 'snow' || ahead.kind === 'snow'),
    storm: auto && (today.kind === 'storm' || ahead.kind === 'storm'),
  };
  const level = { ...now, galaxy: galaxy.level };
  const seen = (what: Wonder) => level[what] > SEEN[what] && (what !== 'rainbow' || (auto && low(hour)));
  // A rainbow outlasts the rain that made it, so it needs no forecast.
  return WONDERS.filter((what) => expected[what] || (what === 'rainbow' && seen(what))).map((what) => ({
    what,
    here: seen(what),
  }));
}

/** Decides what is told and for how long, so that every wonder is told once and none of them for ever. */
export function createHerald() {
  const told = new Map<Wonder, { waited: number; stayed: number; over: boolean }>();
  let shown: Wonder | undefined;
  return {
    /** Closed by hand: not a word more about this one. */
    dismiss() {
      const news = shown && told.get(shown);
      if (news) news.over = true;
    },
    /** `dt` counts real seconds, and is 0 while the news cannot be seen. */
    update(dt: number, coming: News[]): News | undefined {
      for (const what of told.keys()) if (!coming.some((news) => news.what === what)) told.delete(what);
      const next = coming.find(({ what }) => !told.get(what)?.over);
      shown = next?.what;
      if (!next) return undefined;
      const news = told.get(next.what) ?? { waited: 0, stayed: 0, over: false };
      told.set(next.what, news);
      if (next.here) news.stayed += dt;
      else news.waited += dt;
      news.over = news.stayed >= STAYS || news.waited >= WAITS;
      return next;
    },
  };
}
