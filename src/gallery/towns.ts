import { C } from '../building/pieces';
import { crownOf, type Crown } from '../building/towers';
import { cellAt, hash } from '../core/grid';
import { Town } from '../core/town';
import type { NightEvent } from '../environment/forecast';
import type { Flash } from '../environment/lightningShape';
import type { WeatherKind } from '../environment/weather';
import type { Board, Spot, Wish } from './boards';

export function emptyTown(irregular = false) {
  const town = new Town();
  town.clear();
  town.irregular = irregular;
  return town;
}
function tower(town: Town, i: number, floors: number, tone: number) {
  for (let f = 0; f < floors; f++) town.build(i, f, tone);
}
function spotOf(town: Town, i: number, name: string, size: number, y = size / 2 - 0.6): Spot {
  const [x, z] = town.warpOf(i)(0, 0);
  return { name, at: [x, y, z], size };
}

export function houses({ irregular }: Wish): Board {
  const town = emptyTown(irregular);
  const spots = C.walls.map((_, tone) => {
    const i = cellAt(-6 + 3 * (tone % 5), tone < 5 ? -2 : 1);
    tower(town, i, 2, tone);
    return spotOf(town, i, `Màu ${tone + 1}`, 5.5);
  });
  return { town, spots };
}

const CROWNS: [Crown, string][] = [
  ['lighthouse', 'Hải đăng'],
  ['clock', 'Tháp đồng hồ'],
  ['belfry', 'Tháp chuông'],
  ['dome', 'Mái vòm'],
  ['spire', 'Chóp nhọn'],
  ['garden', 'Vườn trên mái'],
  ['terrace', 'Sân thượng'],
];
/** What a tower wears depends on its place, so look for the places that give each kind. */
export function crowns({ irregular }: Wish): Board {
  const town = emptyTown(irregular),
    spots: Spot[] = [],
    taken: [number, number][] = [];
  CROWNS.forEach(([crown, name], n) => {
    const floors = crown === 'terrace' ? 2 : 4,
      tone = crown === 'lighthouse' ? 1 : (n * 3) % C.walls.length;
    const middle = [-6 + 4 * (n % 4), n < 4 ? -2 : 3];
    let best = Infinity,
      found: [number, number] | undefined;
    for (let x = -9; x <= 9; x++)
      for (let z = -6; z <= 6; z++) {
        const far = Math.hypot(x - middle[0], z - middle[1]);
        if (far >= best || taken.some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z)) < 3)) continue;
        const i = cellAt(x, z);
        if (crownOf(town, i, floors - 1, tone) !== crown) continue;
        // A low tower only gets a flat top in some places. Others have a tiled roof.
        if (floors < 4 && hash(i, 47) >= 0.33) continue;
        best = far;
        found = [x, z];
      }
    if (!found) return;
    taken.push(found);
    const i = cellAt(...found);
    tower(town, i, floors, tone);
    spots.push(spotOf(town, i, name, 6, floors * 2.3 - 0.4));
  });
  return { town, spots };
}

export function places({ irregular }: Wish): Board {
  const town = emptyTown(irregular),
    at = (x: number, z: number) => cellAt(x, z);
  for (let x = -8; x <= -6; x++) for (let z = -3; z <= -1; z++) if (x !== -7 || z !== -2) tower(town, at(x, z), 2, 3);
  town.setBase(at(-7, -2), 'road');
  tower(town, at(-2, -2), 1, 0);
  tower(town, at(0, -2), 2, 2);
  town.setBase(at(-1, -2), 'road');
  town.build(at(-1, -2), 1, 4);
  town.build(at(8, -3), 1, 6);
  town.build(at(8, -3), 2, 6);
  for (const x of [-7, -6, -5]) town.setBase(at(x, 3), 'road');
  town.setBase(at(-6, 3), 'water');
  for (const [n, floors] of [2, 4, 1, 3].entries()) tower(town, at(3 + n, 4), floors, n * 2);
  let garden = -1;
  for (let x = -2; x <= 0 && garden < 0; x++)
    for (let z = 2; z <= 5 && garden < 0; z++) if (hash(at(x, z), 18) <= 0.31) garden = at(x, z);
  if (garden >= 0) town.setBase(garden, 'road');
  return {
    town,
    spots: [
      spotOf(town, at(-7, -2), 'Sân trong', 11, 2),
      spotOf(town, at(-1, -2), 'Gác bắc qua phố', 10, 2),
      spotOf(town, at(8, -3), 'Nhà trên biển', 8, 3),
      spotOf(town, at(-6, 3), 'Cầu cảng', 9, 0),
      ...(garden < 0 ? [] : [spotOf(town, garden, 'Vườn biển', 4.5, 0.9)]),
      spotOf(town, at(4, 4), 'Dãy nhà liền', 13, 4),
    ],
  };
}

/** Houses in the air, in all the ways they can be held up. */
export function stilts({ irregular }: Wish): Board {
  const town = emptyTown(irregular);
  /** Rooms on one floor, `wide` by `deep` cells. */
  const lift = (x: number, z: number, wide: number, deep: number, f: number, tone: number) => {
    for (let u = 0; u < wide; u++) for (let v = 0; v < deep; v++) town.build(cellAt(x + u, z + v), f, tone);
  };
  lift(-9, -4, 1, 1, 1, 3);
  lift(-5, -4, 3, 2, 2, 1);
  tower(town, cellAt(1, -4), 5, 0);
  town.build(cellAt(2, -4), 3, 0);
  town.build(cellAt(1, -3), 1, 0);
  for (const x of [5, 9]) tower(town, cellAt(x, -4), 4, 5);
  lift(6, -4, 3, 1, 2, 5);
  lift(-9, 3, 2, 1, 6, 4);
  town.build(cellAt(-9, 4), 6, 4);
  for (const x of [-4, -2]) tower(town, cellAt(x, 3), 2, 2);
  town.setBase(cellAt(-3, 3), 'road');
  town.build(cellAt(-3, 3), 1, 2);
  lift(1, 3, 7, 1, 1, 8);
  return {
    town,
    spots: [
      spotOf(town, cellAt(-9, -4), 'Một phòng', 7, 1.6),
      spotOf(town, cellAt(-4, -4), 'Sàn rộng', 13, 2.6),
      spotOf(town, cellAt(1, -4), 'Vươn ra từ tháp', 14, 5),
      spotOf(town, cellAt(7, -4), 'Cầu nhà giữa hai tháp', 15, 4),
      spotOf(town, cellAt(-9, 3), 'Cột rất cao', 19, 7),
      spotOf(town, cellAt(-3, 3), 'Cổng qua phố', 9, 2.4),
      spotOf(town, cellAt(4, 3), 'Nhịp dài', 20, 2),
    ],
  };
}

export function quarter({ irregular }: Wish): Board {
  const town = new Town();
  town.irregular = irregular;
  town.starter();
  return { town, spots: [{ name: 'Góc phố khởi đầu', at: [-6, 2, 0], size: 17 }] };
}

const LOW: Pick<NonNullable<Spot['look']>, 'eye' | 'target'> = { eye: [4, -0.75, 74], target: [-5, 13, 0] };
const sky = (name: string, hour: number, weather: WeatherKind = 'clear', event?: NightEvent): Spot => ({
  name,
  at: [-6, 2, 0],
  size: 17,
  look: { ...LOW, hour, weather, event },
});
/** One kind of lightning, again and again, every 7 to 15 seconds as in the game. */
const flashing = (name: string, flash: Flash): Spot => ({
  name,
  at: [-6, 2, 0],
  size: 17,
  look: { ...LOW, hour: 19, weather: 'storm', flash },
});
/** Looks away from the sun as a shower ends. The bow is there after some 16 seconds and gone after a minute. */
const RAINBOW: Spot = {
  name: 'Cầu vồng sau mưa (đợi 16 giây)',
  at: [-6, 2, 0],
  size: 17,
  look: { eye: [-30, -0.75, -67], target: [6, 9, -7], hour: 16.3, weather: 'rain', then: 'clear' },
};
export function skies(wish: Wish): Board {
  return {
    ...quarter(wish),
    spots: [
      sky('Bình minh', 6.3),
      sky('Buổi sáng', 9),
      sky('Giữa trưa', 12),
      sky('Hoàng hôn', 18),
      sky('Đêm và Ngân Hà', 23),
      sky('Mưa sao băng', 22, 'clear', 'meteors'),
      sky('Cực quang', 22, 'clear', 'aurora'),
      sky('Nhiều mây', 10, 'cloudy'),
      sky('Mưa', 14, 'rain'),
      sky('Mưa bóng mây', 16.5, 'sunshower'),
      RAINBOW,
      sky('Giông, sấm chớp', 15, 'storm'),
      flashing('Chớp nhì nhằng trên mây', 'veins'),
      flashing('Sét đánh xuống biển', 'bolt'),
      sky('Sương mù', 8, 'fog'),
      sky('Tuyết', 11, 'snow'),
    ],
  };
}
