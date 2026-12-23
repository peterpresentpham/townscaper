import { C } from '../building/pieces';
import { crownOf, type Crown } from '../building/towers';
import { cellAt, hash } from '../core/grid';
import { Town } from '../core/town';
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

export function quarter({ irregular }: Wish): Board {
  const town = new Town();
  town.irregular = irregular;
  town.starter();
  return { town, spots: [{ name: 'Góc phố khởi đầu', at: [-6, 2, 0], size: 17 }] };
}

const LOW: Pick<NonNullable<Spot['look']>, 'eye' | 'target'> = { eye: [4, -0.75, 74], target: [-5, 13, 0] };
const sky = (name: string, hour: number, weather: WeatherKind = 'clear'): Spot => ({
  name,
  at: [-6, 2, 0],
  size: 17,
  look: { ...LOW, hour, weather },
});
export function skies(wish: Wish): Board {
  return {
    ...quarter(wish),
    spots: [
      sky('Bình minh', 6.3),
      sky('Buổi sáng', 9),
      sky('Giữa trưa', 12),
      sky('Hoàng hôn', 18),
      sky('Đêm và Ngân Hà', 23),
      sky('Nhiều mây', 10, 'cloudy'),
      sky('Mưa', 14, 'rain'),
      sky('Giông, sấm chớp', 15, 'storm'),
      sky('Sương mù', 8, 'fog'),
      sky('Tuyết', 11, 'snow'),
    ],
  };
}
