import { DataUtils } from 'three';
import { createField, type Field } from './field';
import { PER_BLOCK, relight, type Light } from './relight';
import { splat, type Shape, type Splat } from './voxels';

/** `shapes` holds what was built, changed or, when null, taken down since the last order. */
export interface Order {
  shapes: [id: number, shape: Shape | null][];
  light: Light;
}
/** Three pictures of the grid stacked along y, four half floats a block. Null when nothing is built. */
export interface Answer {
  texels: Uint16Array<ArrayBuffer>;
  size: Field['size'];
  min: Field['min'];
  /** Paint of every block, with 255 in alpha where there is a surface. Only when the town has changed. */
  town?: Uint8Array<ArrayBuffer>;
}

const splats = new Map<number, Splat>();
let field: Field | null = null,
  last: Float32Array | undefined;

function pictures({ size: [X, Y, Z] }: Field, light: Float32Array) {
  const texels = new Uint16Array(PER_BLOCK * X * Y * Z);
  for (let z = 0, from = 0; z < Z; z++)
    for (let y = 0; y < Y; y++)
      for (let x = 0; x < X; x++)
        for (let part = 0; part < 3; part++) {
          const to = 4 * (x + X * (y + Y * part + 3 * Y * z));
          for (let k = 0; k < 4; k++) texels[to + k] = DataUtils.toHalfFloat(light[from++]);
        }
  return texels;
}

function portrait({ kind, surfaces, paint }: Field) {
  const town = new Uint8Array(4 * kind.length);
  for (const at of surfaces) {
    for (let k = 0; k < 3; k++) town[4 * at + k] = Math.min(255, Math.round(255 * paint[3 * at + k]));
    town[4 * at + 3] = 255;
  }
  return town;
}

addEventListener('message', ({ data: { shapes, light } }: MessageEvent<Order>) => {
  for (const [id, shape] of shapes)
    if (shape) splats.set(id, splat(shape));
    else splats.delete(id);
  if (shapes.length) {
    field = createField(splats.values(), field);
    last = undefined;
  }
  if (!field) return postMessage(null);
  last = relight(field, light, last);
  const answer: Answer = { texels: pictures(field, last), size: field.size, min: field.min };
  if (shapes.length) answer.town = portrait(field);
  postMessage(answer, { transfer: [answer.texels.buffer, ...(answer.town ? [answer.town.buffer] : [])] });
});
