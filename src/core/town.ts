// Dữ liệu thị trấn: lưới uốn lượn, luật đặt/dỡ, lưu vào chuỗi ngắn, hoàn tác.
export const N = 14,
  S = 3.2;
const OLD_FLOORS = 4; // chỉ để đọc link cũ
export type Tool = 'house' | 'road' | 'water' | 'erase';
export type Base = 'land' | 'water' | 'road' | 'bridge';
/** Mỗi ô có nền và chồng phòng cao tuỳ ý: null = trống, số = màu tường. Không có null thừa ở cuối. */
export interface Cell {
  t: Base;
  rooms: readonly (number | null)[];
}
type Rooms = Cell['rooms'];
const EMPTY: Rooms = [];
function withRoom(rooms: Rooms, f: number, v: number | null): Rooms {
  const out = [...rooms];
  while (out.length <= f) out.push(null);
  out[f] = v;
  while (out.length && out[out.length - 1] === null) out.pop();
  return out;
}
export type Pt = [number, number];

// Hướng: 0 = +z, 1 = +x, 2 = -z, 3 = -x (khớp phép quay dir * 90° quanh trục y)
export const DIRS: readonly Pt[] = [
  [0, 1],
  [1, 0],
  [0, -1],
  [-1, 0],
];

export function corner(i: number, j: number): Pt {
  // đỉnh lưới, bị đẩy lệch để phố cong tự nhiên
  const x = (i - N / 2) * S,
    z = (j - N / 2) * S;
  return [
    x + 1.7 * Math.sin(z * 0.17 + 0.6) + 0.35 * Math.sin(x * 0.5 + z * 0.9),
    z + 1.5 * Math.sin(x * 0.15 - 0.4) + 0.35 * Math.sin(z * 0.6 - x * 0.8),
  ];
}
export const cellX = (i: number) => i % N,
  cellZ = (i: number) => Math.floor(i / N);
export function hash(...n: number[]): number {
  // ngẫu nhiên cố định theo ô, để chi tiết không nhảy lung tung
  let h = 2166136261;
  for (const v of n) h = Math.imul(h ^ (v + 101), 16777619) ^ (h >>> 13);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// Keep stable cell IDs for saves. Rotate the shared edge of selected pairs of
// quads inside their six-sided perimeter, then relax the shared vertices.
function makeGrid(irregular: boolean) {
  const row = N + 1;
  const quads = Array.from({ length: N * N }, (_, i) => {
    const a = i + cellZ(i);
    return [a, a + 1, a + row + 1, a + row];
  });
  const points: Pt[] = Array.from({ length: row * row }, (_, i) => [i % row, Math.floor(i / row)]);
  if (irregular) {
    for (const [x, z, vertical, reverse] of [
      [2, 1, 1, 0],
      [5, 2, 0, 1],
      [9, 1, 1, 1],
      [11, 3, 0, 0],
      [1, 5, 0, 1],
      [4, 5, 1, 1],
      [8, 5, 0, 0],
      [11, 7, 1, 1],
      [2, 8, 1, 0],
      [5, 9, 0, 1],
      [9, 9, 1, 0],
      [1, 12, 0, 1],
      [5, 11, 1, 0],
      [8, 12, 0, 0],
      [11, 12, 0, 1],
    ]) {
      const i = x + z * N,
        j = i + (vertical ? N : 1);
      const shift = (q: number[], n: number) => q.slice(n).concat(q.slice(0, n));
      const [a, b, , f] = shift(quads[i], vertical);
      const [, c, d, e] = shift(quads[j], vertical);
      // Perimeter a b c d e f. Replace b-e with a-d or c-f.
      quads[i] = shift(reverse ? [a, b, c, f] : [a, d, e, f], (4 - vertical) % 4);
      quads[j] = shift(reverse ? [f, c, d, e] : [a, b, c, d], (4 - vertical) % 4);
    }
  }
  const adjacent = points.map(() => new Set<number>()),
    owners = points.map(() => [] as number[]);
  const edges = new Map<number, number>();
  quads.forEach((q, i) =>
    q.forEach((v, k) => {
      const w = q[(k + 1) % 4];
      adjacent[v].add(w);
      adjacent[w].add(v);
      owners[v].push(i);
      edges.set(v * points.length + w, i);
    }),
  );
  if (irregular) {
    for (let step = 0; step < 14; step++) {
      const prev = points.slice();
      adjacent.forEach((set, v) => {
        if (v < row || v >= N * row || v % row === 0 || v % row === N) return;
        const next: Pt = [0, 0];
        for (const w of set) {
          next[0] += prev[w][0] / set.size;
          next[1] += prev[w][1] / set.size;
        }
        points[v] = next;
      });
    }
  }
  const vertices = points.map(([x, z], i): Pt => {
    if (!irregular) return corner(x, z);
    const u = (x - 7) * S,
      v = (z - 7) * S;
    return [
      u + 1.45 * Math.sin(v * 0.21 + 0.6) + 0.48 * Math.sin(u * 0.28) + (hash(i, 7) - 0.5) * 0.36,
      v + 1.23 * Math.sin(u * 0.19 - 0.4) + 0.57 * Math.sin(v * 0.31) + (hash(i, 9) - 0.5) * 0.36,
    ];
  });
  return quads.map((q) => {
    const [a, b, d, c] = q.map((v) => vertices[v]);
    const neighbors = [2, 1, 0, 3].map((k) => edges.get(q[(k + 1) % 4] * points.length + q[k]) ?? -1);
    const warp = (x: number, z: number): Pt => {
      const u = x / S + 0.5,
        v = z / S + 0.5;
      const f = (k: 0 | 1) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
      return [f(0), f(1)];
    };
    return { neighbors, warp, vertices: q.map((v) => vertices[v]), corners: q.map((v) => owners[v]) };
  });
}
const standard = makeGrid(false),
  organic = makeGrid(true);

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const SIMPLE: readonly Base[] = ['land', 'water', 'road', 'bridge'];
const COLORS = 5; // Legacy encoding uses base 6.
export const WALL_COLORS = 10;

const column = (floors: number, color: number): Cell => ({
  t: 'land',
  rooms: Array.from({ length: floors }, () => color),
});

export class Town {
  cells: Cell[] = Array.from({ length: N * N }, () => ({ t: 'land', rooms: EMPTY }));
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

  /** Các hàm sửa trả về null nếu đã đổi, hoặc lý do không làm được ('' = im lặng). */
  build(i: number, f: number, color: number): string | null {
    const c = this.cells[i];
    if (!c) return 'Đã tới mép bản đồ';
    if (!Number.isInteger(color) || color < 0 || color >= WALL_COLORS || f < 0 || this.has(i, f)) return '';
    if (!f && c.t === 'bridge') return 'Dỡ cầu trước khi xây nhà ở đây';
    this.cells[i] = { t: f ? c.t : 'land', rooms: withRoom(c.rooms, f, color) };
    return null;
  }
  removeRoom(i: number, f: number): string | null {
    if (!this.has(i, f)) return '';
    this.cells[i] = { ...this.cells[i], rooms: withRoom(this.cells[i].rooms, f, null) };
    return null;
  }
  setBase(i: number, tool: 'road' | 'water' | 'erase'): string | null {
    const c = this.cells[i];
    if (this.has(i, 0)) return '';
    const t = tool === 'road' ? 'road' : tool === 'water' && c.t === 'road' ? 'bridge' : 'water';
    if (t === c.t || (tool === 'water' && c.t === 'bridge')) return '';
    this.cells[i] = { ...c, t };
    return null;
  }

  // Định dạng "3.": mỗi ô = nền (+4 nếu có phòng, kèm 2 ký tự số tầng và 1 ký tự mỗi tầng), rồi số ô lặp lại
  encode(): string {
    const codes = this.cells.map((c) => {
      const base = SIMPLE.indexOf(c.t),
        n = c.rooms.length;
      return n
        ? ABC[base + 4] + ABC[n >> 6] + ABC[n & 63] + c.rooms.map((r) => ABC[r === null ? 0 : r + 1]).join('')
        : ABC[base];
    });
    let out = this.irregular ? '4.' : '3.';
    for (let i = 0; i < codes.length;) {
      let n = 1;
      while (n < 64 && codes[i + n] === codes[i]) n++;
      out += codes[i] + ABC[n - 1];
      i += n;
    }
    return out;
  }
  decode(s: string): boolean {
    const cells: Cell[] = [],
      v2 = s.startsWith('2.'),
      v3 = s.startsWith('3.') || s.startsWith('4.');
    for (let i = v2 || v3 ? 2 : 0; i < s.length;) {
      const code = ABC.indexOf(s[i++]);
      let cell: Cell;
      if (code < 0) return false;
      if (code < 4) cell = { t: SIMPLE[code], rooms: EMPTY };
      else if (v3) {
        const n = ABC.indexOf(s[i++] ?? '!') * 64 + ABC.indexOf(s[i++] ?? '!'),
          rooms: (number | null)[] = [];
        if (code > 7 || n < 1) return false;
        for (let f = 0; f < n; f++) {
          const v = ABC.indexOf(s[i++] ?? '!');
          if (v < 0 || v > WALL_COLORS) return false;
          rooms.push(v ? v - 1 : null);
        }
        cell = { t: SIMPLE[code - 4], rooms };
      } else if (v2) {
        if (code > 7) return false;
        let n = ABC.indexOf(s[i++] ?? '!') * 64 + ABC.indexOf(s[i++] ?? '!');
        if (n < 1 || n >= (COLORS + 1) ** OLD_FLOORS) return false;
        const rooms: (number | null)[] = [];
        for (let f = 0; f < OLD_FLOORS; f++) {
          const d = n % (COLORS + 1);
          rooms.unshift(d ? d - 1 : null);
          n = Math.floor(n / (COLORS + 1));
        }
        while (rooms.length && rooms[rooms.length - 1] === null) rooms.pop();
        cell = { t: SIMPLE[code - 4], rooms };
      } else {
        // link cũ: cả cột một màu, xếp từ tầng trệt
        if (code >= 4 + COLORS * OLD_FLOORS) return false;
        cell = column(((code - 4) % OLD_FLOORS) + 1, Math.floor((code - 4) / OLD_FLOORS));
      }
      const count = ABC.indexOf(s[i++] ?? '!') + 1;
      if (count < 1 || cells.length + count > N * N) return false;
      for (let k = 0; k < count; k++) cells.push(cell);
    }
    if (cells.length !== N * N) return false;
    this.irregular = s.startsWith('4.');
    this.cells = cells;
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

  starter(): void {
    // phố nhỏ có sẵn cho lần chơi đầu
    const put = (x: number, z: number, c: Cell) => {
        this.cells[z * N + x] = c;
      },
      base = (t: Base): Cell => ({ t, rooms: EMPTY });
    this.cells = Array.from({ length: N * N }, () => base('water'));
    for (let x = 4; x <= 9; x++) put(x, 7, base(x === 7 ? 'bridge' : 'road'));
    for (const [x, z] of [
      [4, 6],
      [5, 5],
      [6, 5],
      [6, 8],
      [8, 8],
      [9, 8],
      [9, 5],
      [8, 5],
      [5, 9],
    ])
      put(x, z, base('road'));
    const homes = [
      [5, 6, 2, 0],
      [6, 6, 3, 3],
      [6, 4, 2, 4],
      [5, 4, 1, 1],
      [8, 6, 4, 1],
      [9, 6, 2, 0],
      [9, 4, 2, 2],
      [8, 4, 1, 3],
      [4, 8, 1, 4],
      [5, 8, 2, 1],
      [6, 9, 1, 0],
      [8, 9, 2, 2],
      [9, 9, 1, 3],
    ];
    for (const [x, z, floors, color] of homes) put(x, z, column(floors, color));
    this.saved = this.encode();
  }
}
