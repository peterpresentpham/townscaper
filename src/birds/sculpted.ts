// Reads the shape of a gull, which gull.py sculpts in Blender.
import * as THREE from 'three';

/** One gull for close by and one for far away. The bill points to +z, the wings are stretched out flat. */
export async function loadGulls() {
  const data = await (await fetch(new URL('./gull.bin', import.meta.url))).arrayBuffer();
  let at = 0;
  const take = <T>(bytes: number, read: (from: number) => T) => {
    const list = read(at);
    at += Math.ceil(bytes / 4) * 4;
    return list;
  };
  const read = (): Packed => {
    const [corners, count] = take(8, (from) => new Uint32Array(data, from, 2));
    return {
      position: take(6 * corners, (from) => new Int16Array(data, from, 3 * corners)),
      index: take(2 * count, (from) => new Uint16Array(data, from, count)),
      // Three numbers for the normal, one for the light.
      facing: take(4 * corners, (from) => new Int8Array(data, from, 4 * corners)),
      // Joint, how much it follows the joint, colour, mottling.
      part: take(4 * corners, (from) => new Int8Array(data, from, 4 * corners)),
    };
  };
  // The file holds the close one first. Whole numbers keep it small.
  const near = unpack(read());
  return { near, far: unpack(read()) };
}

interface Packed {
  position: Int16Array;
  index: Uint16Array<ArrayBuffer>;
  facing: Int8Array;
  part: Int8Array;
}
function unpack({ position, index, facing, part }: Packed) {
  const corners = facing.length / 4,
    normal = new Float32Array(3 * corners),
    light = new Float32Array(3 * corners);
  for (let v = 0; v < corners; v++)
    for (let k = 0; k < 3; k++) {
      normal[3 * v + k] = facing[4 * v + k] / 127;
      light[3 * v + k] = facing[4 * v + 3] / 63;
    }
  const g = new THREE.BufferGeometry();
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.setAttribute(
    'position',
    new THREE.BufferAttribute(
      new Float32Array(position).map((n) => n / 32767),
      3,
    ),
  );
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(light, 3));
  g.setAttribute(
    'part',
    new THREE.BufferAttribute(
      new Float32Array(part).map((n, i) => (i % 2 ? n / 100 : n)),
      4,
    ),
  );
  return g;
}
