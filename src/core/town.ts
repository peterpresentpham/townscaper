// The town itself: what may be built where, undo and redo.
import { WALL_COLORS, WATER, type Cell } from './cell.ts';
import { MAX_FLOORS } from './config.ts';
import { decodeTown, encodeTown } from './code.ts';
import { CELLS, cellAt, makeGrid } from './grid.ts';

export type Tool = 'house' | 'road' | 'water' | 'erase';
type Rooms = Cell['rooms'];
const EMPTY: Rooms = [];

/**
 * Two rows of houses with a canal between them, seen from above. The near end is at the bottom.
 * `..` water, `__` quay, `==` bridge, otherwise the number of floors and the wall colour.
 */
const STARTER = {
  x: -4,
  z: -2,
  rows: [
    '33 __ .. .. 31', //
    '20 __ .. .. 24',
    '14 __ == == __',
    '11 __ .. .. 43',
    '__ __ .. .. 20',
  ],
};

function withRoom(rooms: Rooms, f: number, v: number | null): Rooms {
  const out = [...rooms];
  while (out.length <= f) out.push(null);
  out[f] = v;
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}

const standard = makeGrid(false),
  organic = makeGrid(true);

/** Why something could not be built. The interface has a sentence for each. */
export type Refusal = '' | 'edge' | 'height' | 'bridge';

export class Town {
  cells: Cell[] = Array.from({ length: CELLS }, () => WATER);
  irregular = true;
  private past: string[] = [];
  private future: string[] = [];
  private saved = this.encode();

  get grid() {
    return this.irregular ? organic : standard;
  }
  warpOf(i: number) {
    return this.grid[i].warp;
  }
  near(i: number, dir: number) {
    return this.grid[i]?.neighbors[dir & 3] ?? -1;
  }
  path(from: number, to: number) {
    const queue = [from],
      parent = new Map([[from, -1]]);
    const [tx, tz] = this.warpOf(to)(0, 0);
    const dist = (i: number) => {
      const [x, z] = this.warpOf(i)(0, 0);
      return Math.hypot(x - tx, z - tz);
    };
    for (const i of queue) {
      if (i === to) break;
      for (const n of this.grid[i].neighbors
        .filter((n) => n >= 0 && !parent.has(n))
        .sort((a, b) => dist(a) - dist(b))) {
        parent.set(n, i);
        queue.push(n);
      }
    }
    const route: number[] = [];
    for (let n = to; n !== from; n = parent.get(n)!) route.push(n);
    return route.reverse();
  }
  at(i: number, dir: number): Cell | undefined {
    return this.cells[this.near(i, dir)];
  }
  has(i: number, f: number): boolean {
    return (this.cells[i]?.rooms[f] ?? null) !== null;
  }
  hasAt(i: number, dir: number, f: number): boolean {
    return this.has(this.near(i, dir), f);
  }

  /** Editing returns null when it worked, or else the reason why not. '' needs no message. */
  build(i: number, f: number, color: number): Refusal | null {
    const c = this.cells[i];
    if (!c) return 'edge';
    if (!Number.isInteger(color) || color < 0 || color >= WALL_COLORS || f < 0 || this.has(i, f)) return '';
    if (f >= MAX_FLOORS) return 'height';
    if (!f && c.t === 'bridge') return 'bridge';
    this.cells[i] = { t: f ? c.t : 'land', rooms: withRoom(c.rooms, f, color) };
    return null;
  }
  removeRoom(i: number, f: number): Refusal | null {
    if (!this.has(i, f)) return '';
    this.cells[i] = { ...this.cells[i], rooms: withRoom(this.cells[i].rooms, f, null) };
    return null;
  }
  setBase(i: number, tool: 'road' | 'water' | 'erase'): Refusal | null {
    const c = this.cells[i];
    if (this.has(i, 0)) return '';
    const t = tool === 'road' ? 'road' : tool === 'water' && c.t === 'road' ? 'bridge' : 'water';
    if (t === c.t || (tool === 'water' && c.t === 'bridge')) return '';
    this.cells[i] = { ...c, t };
    return null;
  }

  encode(): string {
    return encodeTown(this.cells, this.irregular);
  }
  decode(s: string): boolean {
    const town = decodeTown(s);
    if (!town) return false;
    this.cells = town.cells;
    this.irregular = town.irregular;
    return true;
  }
  load(s: string): boolean {
    if (!this.decode(s)) return false;
    this.saved = this.encode();
    return true;
  }
  commit(): void {
    const now = this.encode();
    if (now === this.saved) return;
    this.past.push(this.saved);
    this.future = [];
    this.saved = now;
  }
  private step(from: string[], to: string[]): boolean {
    const s = from.pop();
    if (s === undefined) return false;
    to.push(this.saved);
    this.decode(s);
    this.saved = s;
    return true;
  }
  undo(): boolean {
    return this.step(this.past, this.future);
  }
  redo(): boolean {
    return this.step(this.future, this.past);
  }
  get canUndo(): boolean {
    return this.past.length > 0;
  }
  get canRedo(): boolean {
    return this.future.length > 0;
  }

  get isEmpty(): boolean {
    return this.cells.every((c) => c.t === 'water' && !c.rooms.length);
  }
  /** Back to open sea. Undo brings the town back. */
  clear(): void {
    this.cells = this.cells.map(() => WATER);
    this.commit();
  }
  /** The first visit starts with a corner of a canal town, small enough to change or clear. */
  starter(): void {
    this.cells = this.cells.map(() => WATER);
    STARTER.rows.forEach((row, z) =>
      row.split(' ').forEach((mark, x) => {
        const i = cellAt(STARTER.x + x, STARTER.z + z);
        if (mark === '__') this.cells[i] = { t: 'road', rooms: EMPTY };
        else if (mark === '==') this.cells[i] = { t: 'bridge', rooms: EMPTY };
        else if (mark !== '..') {
          const [floors, color] = [...mark].map(Number);
          this.cells[i] = { t: 'land', rooms: Array.from({ length: floors }, () => color) };
        }
      }),
    );
    this.saved = this.encode();
  }
}
