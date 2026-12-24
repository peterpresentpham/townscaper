import * as THREE from 'three';
import { S, type Pt } from '../core/grid';
import type { Town } from '../core/town';

/** World units covered by the map of the coast, for all but wide towns. */
const EXTENT = 64;
/** Water kept around the town on it. */
const MARGIN = 14;
/** Pixels across the map of distances, and the largest distance it knows. */
const FIELD = 320;
export const FAR_FROM_SHORE = 14;
/** The same for the distance to the nearest post that stands in the sea. */
export const FAR_FROM_POST = 2;

/** Squared distance to the nearest zero along one row or column, in place. */
function spread(line: Float64Array, size: number, found: Int32Array, limits: Float64Array, out: Float64Array) {
  let k = 0;
  found[0] = 0;
  limits[0] = -Infinity;
  limits[1] = Infinity;
  const meet = (q: number, v: number) => (line[q] + q * q - line[v] - v * v) / (2 * q - 2 * v);
  for (let q = 1; q < size; q++) {
    let at = meet(q, found[k]);
    while (at <= limits[k]) at = meet(q, found[--k]);
    found[++k] = q;
    limits[k] = at;
    limits[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < size; q++) {
    while (limits[k + 1] < q) k++;
    out[q] = (q - found[k]) ** 2 + line[found[k]];
  }
  line.set(out);
}

/** Water is as calm as there is land within this many units of it. */
const SHELTER = 7;

/** Mean over `reach` pixels to either side along one row or column, in place. */
function soften(line: Float64Array, reach: number, out: Float64Array) {
  const size = line.length;
  let sum = 0;
  for (let q = 0; q < reach; q++) sum += line[q];
  for (let q = 0; q < size; q++) {
    if (q + reach < size) sum += line[q + reach];
    if (q > reach) sum -= line[q - reach - 1];
    out[q] = sum / (2 * reach + 1);
  }
  line.set(out);
}

/**
 * A map of how far each piece of water is from land (r) and from a post (g), for foam and shallow water, and of
 * how much land lies around it (b), for calm harbours.
 */
export function createCoast() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = FIELD;
  const plan = canvas.getContext('2d', { willReadFrequently: true })!;
  const bytes = new Uint8Array(4 * FIELD * FIELD).fill(255);
  const field = new THREE.DataTexture(bytes, FIELD, FIELD, THREE.RGBAFormat);
  field.minFilter = field.magFilter = THREE.LinearFilter;
  const grid = new Float64Array(FIELD * FIELD),
    line = new Float64Array(FIELD),
    out = new Float64Array(FIELD),
    found = new Int32Array(FIELD),
    limits = new Float64Array(FIELD + 1);
  const uniforms = { coast: { value: field }, coastExtent: { value: EXTENT } };

  let known = '',
    posts = '';

  function draw(town: Town, extent: number) {
    const place = (v: number) => (v / extent + 0.5) * FIELD;
    plan.clearRect(0, 0, FIELD, FIELD);
    plan.beginPath();
    town.cells.forEach((cell, i) => {
      if (cell.t === 'bridge' || cell.t === 'water') return;
      town.grid[i].vertices.forEach(([x, z], k) => {
        if (k) plan.lineTo(place(x), place(z));
        else plan.moveTo(place(x), place(z));
      });
      plan.closePath();
    });
    plan.fill();
  }
  function shelter(data: Uint8ClampedArray, extent: number) {
    const land = new Float64Array(FIELD * FIELD),
      reach = Math.round((SHELTER * FIELD) / extent / 2);
    for (let i = 0; i < land.length; i++) land[i] = data[4 * i + 3];
    // Twice over makes the rim soft.
    for (let round = 0; round < 2; round++) {
      for (let x = 0; x < FIELD; x++) {
        for (let z = 0; z < FIELD; z++) line[z] = land[z * FIELD + x];
        soften(line, reach, out);
        for (let z = 0; z < FIELD; z++) land[z * FIELD + x] = line[z];
      }
      for (let z = 0; z < FIELD; z++) {
        line.set(land.subarray(z * FIELD, (z + 1) * FIELD));
        soften(line, reach, out);
        land.set(line, z * FIELD);
      }
    }
    for (let i = 0; i < land.length; i++) bytes[4 * i + 2] = land[i];
  }
  function measure(extent: number) {
    const { data } = plan.getImageData(0, 0, FIELD, FIELD);
    // A pixel the edge runs through starts part of the way, which keeps slanted shores smooth.
    for (let i = 0; i < grid.length; i++) {
      const land = data[4 * i + 3] / 255;
      grid[i] = land ? Math.max(0, 0.5 - land) ** 2 : 1e9;
    }
    shelter(data, extent);
    for (let x = 0; x < FIELD; x++) {
      for (let z = 0; z < FIELD; z++) line[z] = grid[z * FIELD + x];
      spread(line, FIELD, found, limits, out);
      for (let z = 0; z < FIELD; z++) grid[z * FIELD + x] = line[z];
    }
    for (let z = 0; z < FIELD; z++) {
      line.set(grid.subarray(z * FIELD, (z + 1) * FIELD));
      spread(line, FIELD, found, limits, out);
      for (let x = 0; x < FIELD; x++)
        bytes[4 * (z * FIELD + x)] = Math.min(255, (Math.sqrt(line[x]) * extent * 255) / FIELD / FAR_FROM_SHORE);
    }
    field.needsUpdate = true;
  }
  function stamp(feet: Pt[], extent: number) {
    for (let i = 1; i < bytes.length; i += 4) bytes[i] = 255;
    const unit = extent / FIELD,
      reach = Math.ceil(FAR_FROM_POST / unit);
    for (const [x, z] of feet) {
      const [u, v] = [x, z].map((n) => (n / extent + 0.5) * FIELD - 0.5);
      for (let j = Math.ceil(v) - reach; j < v + reach; j++)
        for (let i = Math.ceil(u) - reach; i < u + reach; i++) {
          if (i < 0 || j < 0 || i >= FIELD || j >= FIELD) continue;
          const at = 4 * (j * FIELD + i) + 1;
          bytes[at] = Math.min(bytes[at], (Math.hypot(i - u, j - v) * unit * 255) / FAR_FROM_POST);
        }
    }
    field.needsUpdate = true;
  }
  return {
    uniforms,
    /** Slow, and most changes only touch houses, so it stops when the land is still the same. */
    update(town: Town, feet: Pt[]) {
      const land = town.irregular + town.cells.map((c) => +(c.t === 'bridge' || c.t === 'water')).join('');
      const standing = land + feet.join();
      if (standing === posts) return;
      posts = standing;
      let reach = Math.max(0, ...feet.flat().map(Math.abs));
      town.cells.forEach((cell, i) => {
        if (cell.t === 'bridge' || cell.t === 'water') return;
        for (const v of town.warpOf(i)(0, 0)) reach = Math.max(reach, Math.abs(v));
      });
      const extent = Math.max(EXTENT, 2 * (reach + S + MARGIN));
      const same = land === known && uniforms.coastExtent.value === extent;
      uniforms.coastExtent.value = extent;
      stamp(feet, extent);
      if (same) return;
      known = land;
      draw(town, extent);
      measure(extent);
    },
  };
}
