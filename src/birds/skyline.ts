import type * as THREE from 'three';

/** Width of one square of the height map. */
const STEP = 1.6;

/** How high the town stands, on a coarse map that birds can read quickly. */
export function createSkyline(sea: number) {
  let left = 0,
    back = 0,
    wide = 0,
    deep = 0,
    heights = new Float32Array(0);
  function at(x: number, z: number) {
    const i = Math.floor((x - left) / STEP),
      j = Math.floor((z - back) / STEP);
    return i < 0 || j < 0 || i >= wide || j >= deep ? sea : heights[j * wide + i];
  }
  return {
    at,
    rebuild(boxes: THREE.Box3[], bounds: THREE.Box3) {
      left = bounds.min.x - STEP;
      back = bounds.min.z - STEP;
      wide = Math.ceil((bounds.max.x - left) / STEP) + 1;
      deep = Math.ceil((bounds.max.z - back) / STEP) + 1;
      heights = new Float32Array(wide * deep).fill(sea);
      for (const { min, max } of boxes)
        for (let j = Math.floor((min.z - back) / STEP); j <= Math.floor((max.z - back) / STEP); j++)
          for (let i = Math.floor((min.x - left) / STEP); i <= Math.floor((max.x - left) / STEP); i++) {
            const n = j * wide + i;
            if (i >= 0 && j >= 0 && i < wide && j < deep) heights[n] = Math.max(heights[n], max.y);
          }
    },
    /** The highest point met when leaving (x, z) in the direction `yaw`. */
    ahead(x: number, z: number, yaw: number, range: number, from = 0) {
      let top = sea;
      for (let d = from; d <= range; d += STEP * 0.7)
        top = Math.max(top, at(x + d * Math.sin(yaw), z + d * Math.cos(yaw)));
      return top;
    },
  };
}
export type Skyline = ReturnType<typeof createSkyline>;
