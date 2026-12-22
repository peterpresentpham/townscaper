export const BASES = ['land', 'water', 'road', 'bridge'] as const;
export type Base = (typeof BASES)[number];
/** A base and the rooms stacked on it: null is a gap, a number is a wall colour. The top room is never null. */
export interface Cell {
  t: Base;
  rooms: readonly (number | null)[];
}
export const WALL_COLORS = 10;
/** Open sea. Cells are never changed in place, so every empty cell can share this one. */
export const WATER: Cell = { t: 'water', rooms: [] };
