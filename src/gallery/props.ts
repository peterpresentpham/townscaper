import * as THREE from 'three';
import { LOOKS, STANDING } from '../birds/plumage';
import { newBird } from '../birds/bird';
import { planter, potted } from '../building/facades';
import { C } from '../building/pieces';
import { dinghy } from '../environment/harbor';
import { waterline } from '../environment/sea';
import { frameOf, poles } from '../railway/pole';
import { CAR } from '../railway/style';
import { STATION_X, TRACK_Z } from '../railway/track';
import { Kit } from '../render/kit';
import { COATS } from '../cats/cat';
import { Way } from '../cats/sculpted';
import type { Board, Point, Spot, Wish } from './boards';
import { CAT_COATS, CAT_WAYS, FLOWERS, GULLS, POTS, TREES } from './names';
import { emptyTown } from './towns';

/** Things on stone blocks in rows, `gap` apart. */
function onBlocks(
  names: string[],
  { mats }: Wish,
  { across, gap, side, size }: { across: number; gap: number; side: number; size: number },
  draw: (k: Kit, n: number) => void,
): Board {
  const k = new Kit(17);
  const spots = names.map((name, n): Spot => {
    const rows = Math.ceil(names.length / across),
      x = ((n % across) - (across - 1) / 2) * gap,
      z = (Math.floor(n / across) - (rows - 1) / 2) * gap;
    k.box(side, 0.16, side, [x, -0.08, z], C.cream);
    k.box(side - 0.12, 1.5, side - 0.12, [x, -0.9, z], C.stone);
    k.at([x, 0, z], 0, () => draw(k, n));
    return { name, at: [x, 0.42 * size, z], size };
  });
  return { town: emptyTown(), spots, props: [k.build(mats)] };
}
export const trees = (wish: Wish) =>
  onBlocks(TREES, wish, { across: 6, gap: 4.4, side: 1.8, size: 2.6 }, (k, n) => {
    k.box(1.55, 0.2, 1.55, [0, 0.1, 0], C.cream);
    k.box(1.4, 0.08, 1.4, [0, 0.21, 0], '#78b973');
    k.plant('tree', [0, 0, 0], n + TREES.length * wish.version);
  });
export const flowers = (wish: Wish) =>
  onBlocks(FLOWERS, wish, { across: 5, gap: 1.7, side: 1.1, size: 0.95 }, (k, n) =>
    planter(k, 0, 0.09, 0, n + FLOWERS.length * wish.version),
  );
export const pots = (wish: Wish) =>
  onBlocks(POTS, wish, { across: 4, gap: 1.9, side: 0.9, size: 1.5 }, (k, n) =>
    potted(k, 0, 0, 0, n + POTS.length * wish.version),
  );

export function gulls(wish: Wish): Board {
  const names = GULLS.map((name) => `${name}, đậu`),
    board = onBlocks(names, wish, { across: 4, gap: 2.4, side: 0.7, size: 0.9 }, () => {}),
    sizes = LOOKS.map((l) => l.size);
  const birds = LOOKS.flatMap((look, n) =>
    [false, true].map((flying) => {
      const bird = newBird(n, sizes),
        [x, , z] = board.spots[n].at;
      Object.assign(bird, { look: n, size: look.size, mode: flying ? 'cruise' : 'perched' });
      bird.pos.set(x, flying ? 1.9 : STANDING * look.size, z);
      bird.rotation.y = 0.9;
      if (!flying) bird.pose.fold = 1;
      return bird;
    }),
  );
  for (const spot of board.spots) spot.at[1] = 0.3;
  const flying = GULLS.map((name, n): Spot => {
    const [x, , z] = board.spots[n].at;
    return { name: `${name}, bay`, at: [x, 1.9, z], size: 1.6 };
  });
  return { ...board, birds, spots: [...flying, ...board.spots] };
}
/** Every coat, and every way to be a cat. The walking ones walk on the spot. */
export function cats(wish: Wish): Board {
  const ways = [Way.Sitting, Way.Loaf, Way.Curled, Way.Walking],
    names = COATS.flatMap((_, coat) => ways.map((_way, w) => `${CAT_COATS[coat]}, ${CAT_WAYS[w]}`)),
    board = onBlocks(names, wish, { across: 4, gap: 1.1, side: 0.62, size: 0.55 }, () => {});
  for (const spot of board.spots) spot.at[1] = 0.14;
  const sitters = names.map((_, n) => ({
    place: new THREE.Vector3(board.spots[n].at[0], 0, board.spots[n].at[2]),
    turn: 0.75,
    coat: Math.floor(n / ways.length),
    pose: { way: ways[n % ways.length], headYaw: 0, headPitch: 0, gait: 0, stride: 0, clock: 7 * n, shown: 1 },
  }));
  return { ...board, cats: sitters };
}
export function boats({ mats }: Wish): Board {
  const moored = [-2.2, 2.2].map((x) => new THREE.Vector3(x, waterline, 0));
  const props = moored.map((at, n) => {
    const boat = dinghy(mats, n);
    boat.position.copy(at);
    boat.rotation.y = 0.8;
    return boat;
  });
  const spots = ['Thuyền xanh', 'Thuyền đỏ'].map((name, n): Spot => ({
    name,
    at: [moored[n].x, waterline + 0.75, 0],
    size: 2.6,
  }));
  return { town: emptyTown(), spots, props, boats: moored };
}

export function train(): Board {
  const pitch = CAR.length + 0.55,
    y = waterline + 1.5;
  const near = poles.reduce((a, b) => (Math.abs(b.s - 24) < Math.abs(a.s - 24) ? b : a)),
    foot = new THREE.Vector3().setFromMatrixPosition(frameOf(near));
  const car = (n: number): Point => [STATION_X + n * pitch, y, TRACK_Z];
  return {
    town: emptyTown(),
    train: true,
    spots: [
      { name: 'Cả đoàn tàu', at: car(0), size: 20, trip: 0 },
      { name: 'Toa đầu', at: car(-1), size: 9, trip: 0 },
      { name: 'Toa giữa', at: car(0), size: 9, trip: 0 },
      { name: 'Toa cuối', at: car(1), size: 9, trip: 0 },
      { name: 'Hành khách bóng mờ', at: [STATION_X, y + 0.45, TRACK_Z], size: 2.6, trip: 0, level: true },
      { name: 'Ga nhỏ và người xuống', at: [STATION_X - 1.2, y - 0.1, TRACK_Z + 2], size: 9, trip: 2, fixed: true },
      { name: 'Nước bắn khi chạy', at: [STATION_X - pitch - 4, y - 0.6, TRACK_Z], size: 8, trip: 16 },
      { name: 'Cột và dây điện', at: [foot.x, waterline + 3.6, foot.z], size: 8, trip: 0, fixed: true },
    ],
  };
}
