import * as THREE from 'three';

/** Lists of three numbers to a corner. */
export type Corners = Record<string, Float32Array<ArrayBuffer>>;

/**
 * Turns loose triangles into a geometry that keeps every different corner only once. The graphics card then
 * works a corner out once for all triangles around it, and draws exactly the same.
 */
export function weld(parts: Corners): THREE.BufferGeometry {
  const lists = Object.values(parts),
    // Comparing bits is exact, and quicker than comparing numbers.
    bits = lists.map((list) => new Uint32Array(list.buffer, list.byteOffset, list.length)),
    corners = lists[0].length / 3,
    index = new Uint32Array(corners),
    source = new Uint32Array(corners);
  let room = 16;
  while (room < 2 * corners) room *= 2;
  // Numbers of the kept corners, plus one, at places that follow from their bits.
  const table = new Uint32Array(room);
  let kept = 0;
  const same = (a: number, b: number) => {
    for (const list of bits)
      if (list[a] !== list[b] || list[a + 1] !== list[b + 1] || list[a + 2] !== list[b + 2]) return false;
    return true;
  };
  for (let v = 0; v < corners; v++) {
    const at = 3 * v;
    let mixed = 0;
    for (const list of bits)
      for (let k = at; k < at + 3; k++) {
        mixed = Math.imul(mixed ^ list[k], 0x9e3779b1);
        mixed ^= mixed >>> 15;
      }
    let place = mixed & (room - 1);
    while (table[place] && !same(3 * source[table[place] - 1], at)) place = (place + 1) & (room - 1);
    if (!table[place]) {
      source[kept] = v;
      table[place] = ++kept;
    }
    index[v] = table[place] - 1;
  }
  const welded = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(parts)) {
    const out = new Float32Array(3 * kept);
    for (let n = 0; n < kept; n++) for (let k = 0; k < 3; k++) out[3 * n + k] = list[3 * source[n] + k];
    welded.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  welded.setIndex(new THREE.BufferAttribute(kept < 65536 ? new Uint16Array(index) : index, 1));
  return welded;
}
