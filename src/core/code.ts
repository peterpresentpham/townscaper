import { BASES, WALL_COLORS, WATER, type Cell } from './cell.ts';
import { FLOOR_CEILING } from './config.ts';
import { CELLS, cellAt, cellX, cellZ } from './grid.ts';

// A code is the grid, the box around everything that is not open water, then its cells row by row.
// The box counts from the middle of the map, so a code also opens on a map of another size.
//   grid  "6." irregular, "5." gently curved
//   box   first column, first row (two characters each), width (two characters)
//   cell  base (+4 with rooms, then the number of floors and one character a floor), then its run length
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const RUN = 64;
/** Added to columns and rows, which are negative left of the middle. */
const SHIFT = 2048;

const two = (n: number) => ABC[n >> 6] + ABC[n & 63];
const isWater = (c: Cell) => c.t === 'water' && !c.rooms.length;

function cellCode({ t, rooms }: Cell) {
  const base = BASES.indexOf(t);
  if (!rooms.length) return ABC[base];
  return ABC[base + 4] + ABC[rooms.length] + rooms.map((r) => ABC[r === null ? 0 : r + 1]).join('');
}

export function encodeTown(cells: readonly Cell[], irregular: boolean): string {
  let x0 = Infinity,
    x1 = -Infinity,
    z0 = Infinity,
    z1 = -Infinity;
  cells.forEach((cell, i) => {
    if (isWater(cell)) return;
    x0 = Math.min(x0, cellX(i));
    x1 = Math.max(x1, cellX(i));
    z0 = Math.min(z0, cellZ(i));
    z1 = Math.max(z1, cellZ(i));
  });
  const grid = irregular ? '6.' : '5.';
  if (x0 > x1) return grid;
  let out = grid + two(x0 + SHIFT) + two(z0 + SHIFT) + two(x1 - x0 + 1),
    last = '',
    run = 0;
  const flush = () => {
    if (run) out += last + ABC[run - 1];
  };
  for (let z = z0; z <= z1; z++)
    for (let x = x0; x <= x1; x++) {
      const code = cellCode(cells[cellAt(x, z)]);
      if (code === last && run < RUN) run++;
      else {
        flush();
        last = code;
        run = 1;
      }
    }
  flush();
  return out;
}

/** Null when the code is damaged or its town does not fit on this map. */
export function decodeTown(code: string): { cells: Cell[]; irregular: boolean } | null {
  const grid = code.slice(0, 2);
  if (grid !== '6.' && grid !== '5.') return null;
  const cells = Array.from({ length: CELLS }, () => WATER);
  const town = { cells, irregular: grid === '6.' };
  let at = 2;
  if (code.length === at) return town;
  // A character outside the alphabet gives NaN, which fails every check below.
  const one = () => {
    const n = ABC.indexOf(code[at++] ?? '!');
    return n < 0 ? NaN : n;
  };
  const pair = () => one() * 64 + one();
  const x0 = pair() - SHIFT,
    z0 = pair() - SHIFT,
    width = pair();
  if (!(width > 0) || Number.isNaN(x0 + z0)) return null;
  for (let n = 0; at < code.length;) {
    const kind = one();
    if (!(kind < 8)) return null;
    const rooms: (number | null)[] = [];
    if (kind >= 4) {
      const floors = one();
      if (!(floors > 0 && floors <= FLOOR_CEILING)) return null;
      for (let f = 0; f < floors; f++) {
        const tone = one();
        if (!(tone <= WALL_COLORS)) return null;
        rooms.push(tone ? tone - 1 : null);
      }
      if (rooms.at(-1) === null) return null;
    }
    const cell: Cell = { t: BASES[kind & 3], rooms };
    const run = one() + 1;
    if (!(run > 0)) return null;
    for (const end = n + run; n < end; n++) {
      if (isWater(cell)) continue;
      const i = cellAt(x0 + (n % width), z0 + Math.floor(n / width));
      if (i < 0) return null;
      cells[i] = cell;
    }
  }
  return town;
}
