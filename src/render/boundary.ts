import * as THREE from 'three';
import { MAP_SIZE } from '../core/config.ts';
import { cellX, cellZ } from '../core/grid.ts';
import type { Town } from '../core/town';
import { waterline } from '../environment/sea';

/** The line shows once the pointer is this many cells from the edge. */
const NOTICE = 4;
/** Just clear of the waves. */
const LIFT = 0.08;

/** A line on the water around the whole map, seen only when building near it. */
export function createBoundary(scene: THREE.Scene) {
  const material = new THREE.LineDashedMaterial({
    color: '#fff3c4',
    dashSize: 0.9,
    gapSize: 0.5,
    transparent: true,
    depthWrite: false,
  });
  const line = new THREE.LineSegments(new THREE.BufferGeometry(), material);
  line.visible = false;
  line.frustumCulled = false;
  line.renderOrder = 3;
  scene.add(line);
  let drawn: Town['grid'] | undefined;

  return {
    line,
    /** `i` is the cell under the pointer, or -1. */
    show(town: Town, i: number) {
      const half = MAP_SIZE / 2;
      const left = i < 0 ? Infinity : half - Math.max(cellX(i) + 1, -cellX(i), cellZ(i) + 1, -cellZ(i));
      line.visible = left < NOTICE;
      if (!line.visible) return;
      material.opacity = 0.9 * (1 - left / NOTICE);
      if (drawn === town.grid) return;
      drawn = town.grid;
      const points: THREE.Vector3[] = [];
      for (const { neighbors, vertices } of town.grid)
        neighbors.forEach((n, side) => {
          if (n >= 0) return;
          // Corners start at the back left, sides at +z.
          const k = [2, 1, 0, 3][side];
          for (const [x, z] of [vertices[k], vertices[(k + 1) % 4]])
            points.push(new THREE.Vector3(x, waterline + LIFT, z));
        });
      line.geometry.dispose();
      line.geometry = new THREE.BufferGeometry().setFromPoints(points);
      line.computeLineDistances();
    },
  };
}
