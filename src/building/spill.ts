import type { Town } from '../core/town';
import type { Kit } from '../render/kit';
import type { FaceLayout, Opening } from './facadeLayout';
import { wallFrame } from './walls';

/** How far the edge of a quay sticks out past its cell. */
const RIM = 0.34;

/** How far the ground in front of a window goes on before it drops to the water. */
function groundAhead(town: Town, i: number, { d, frame }: FaceLayout, x: number) {
  const street = town.near(i, d),
    far = (town.grid[street].neighbors.indexOf(i) + 2) % 4,
    beyond = town.at(street, far);
  if (beyond && beyond.t !== 'water') return Infinity;
  const edge = wallFrame(town.warpOf(street), far),
    [ox, oz] = edge.place(0, 0),
    [nx, nz] = edge.place(0, 1);
  /** Distance of a point of this wall from that edge, or of one a step in front of it. */
  const past = (z: number) => {
    const [px, pz] = frame.place(x, z);
    return (px - ox) * (nx - ox) + (pz - oz) * (nz - oz);
  };
  const start = past(0),
    pace = past(1) - start;
  return pace > 0.1 ? (RIM - start) / pace : Infinity;
}

/** Light that falls out of a window of the lower two floors. Draw it with the origin at the foot of the window. */
export function spill(k: Kit, town: Town, i: number, face: FaceLayout, o: Opening) {
  const front = town.at(i, face.d);
  // Past the edge of the map lies the open sea.
  const wet = !front || front.t !== 'road';
  k.pane([0, 0, 0.02], o.glow, wet, wet ? Infinity : groundAhead(town, i, face, o.x));
}
