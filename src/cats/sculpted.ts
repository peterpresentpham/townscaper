// Reads the shapes of the cats, which cat.py sculpts in Blender.
import * as THREE from 'three';

/** In the order of the file. */
export enum Way {
  Curled,
  Loaf,
  Sitting,
  Walking,
}
export const WAYS = 4;

/** Every way to be a cat, for close by and for far away. The nose points to +z, the soles stand at 0. */
export async function loadCats() {
  const data = await (await fetch(new URL('./cat.bin', import.meta.url))).arrayBuffer();
  let at = 0;
  const from = (bytes: number) => {
    const start = at;
    at += Math.ceil(bytes / 4) * 4;
    return start;
  };
  // Whole numbers keep the file small: here they turn back into fractions.
  const four = (corners: number, scale: number[]) =>
    new Float32Array(new Int8Array(data, from(4 * corners), 4 * corners)).map((n, i) => n / scale[i % 4]);
  const read = () => {
    const [corners, count] = new Uint32Array(data, from(8), 2),
      g = new THREE.BufferGeometry(),
      position = new Float32Array(new Int16Array(data, from(6 * corners), 3 * corners)).map((n) => n / 32767);
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, from(2 * count), count), 1));
    const facing = four(corners, [127, 127, 127, 100]);
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        facing.filter((_, i) => i % 4 < 3),
        3,
      ),
    );
    // Joint, how much it follows the joint, zone, and light.
    const part = four(corners, [1, 100, 1, 1]);
    for (let v = 0; v < corners; v++) part[4 * v + 3] = facing[4 * v + 3];
    g.setAttribute('part', new THREE.BufferAttribute(part, 4));
    // White, stripes and patches.
    g.setAttribute('fur', new THREE.BufferAttribute(four(corners, [100, 100, 100, 1]), 4));
    return g;
  };
  return Array.from({ length: WAYS }, () => ({ near: read(), far: read() }));
}
