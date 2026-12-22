// These numbers can be set in `.env`. See `.env-example`.
// It can only make the map smaller and the buildings lower than these ceilings, never larger.
const MIN_SIZE = 14,
  SIZE_CEILING = 24;
export const FLOOR_CEILING = 15;
const USUAL_DAY = 10,
  LONGEST_DAY = 1440;

function whole(text: string | undefined, usual: number, min: number, max: number) {
  const n = Number(text || usual);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : usual;
}
// `env` is missing when Node runs the rules without Vite, as the unit tests do.
const env = import.meta.env as Partial<ImportMetaEnv> | undefined;

/** Cells along one side of the map. Always even, so the town has a corner at the very middle. */
export const MAP_SIZE = 2 * Math.round(whole(env?.VITE_MAP_SIZE, SIZE_CEILING, MIN_SIZE, SIZE_CEILING) / 2);
/** The tallest a building can get. */
export const MAX_FLOORS = whole(env?.VITE_MAX_FLOORS, FLOOR_CEILING, 1, FLOOR_CEILING);
/** Real minutes in one full day of the game. */
export const DAY_MINUTES = whole(env?.VITE_DAY_MINUTES, USUAL_DAY, 1, LONGEST_DAY);
