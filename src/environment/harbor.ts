import * as THREE from 'three';
import { Kit, type Materials } from '../render/kit';
import { C } from '../building/pieces';
import { S, hash } from '../core/grid';
import type { Town } from '../core/town';
import { waterline } from './sea';

export function dinghy(mats: Materials, index: number) {
  const k = new Kit(60 + index);
  const hull = new THREE.Shape();
  hull.moveTo(-0.33, -0.75);
  hull.quadraticCurveTo(-0.51, 0.25, 0, 0.99);
  hull.quadraticCurveTo(0.51, 0.25, 0.33, -0.75);
  hull.closePath();
  for (const [j, color] of [index % 2 ? '#c53e34' : '#216187', C.cream, '#a76842'].entries()) {
    const s = 1 - j * 0.076;
    k.add(
      new THREE.ExtrudeGeometry(hull, { depth: j === 0 ? 0.22 : 0.05, bevelEnabled: false, curveSegments: 5 }),
      color,
      { r: [-Math.PI / 2, 0, 0], p: [0, j === 0 ? -0.08 : 0.1 + j * 0.04, 0], s: [s, s, 1] },
    );
  }
  for (const z of [-0.28, 0.34]) k.box(0.63, 0.054, 0.16, [0, 0.24, z], C.cream);
  k.rod([0, 0.23, 0], [0, 1.65, 0], 0.028, C.wood);
  const sail = new THREE.BufferGeometry();
  sail.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0, 1.6, 0, 0.16, 0.47, 0.72, 0, 0.43, 0, 0, 1.39, 0, 0, 0.46, 0, 0.12, 0.49, -0.62],
      3,
    ),
  );
  k.add(sail, C.cream);
  const boat = k.build(mats);
  boat.children.forEach((m) => (m.castShadow = false));
  return boat;
}

export function createHarbor(scene: THREE.Scene, mats: Materials) {
  const boats = Array.from({ length: 3 }, (_, n) => ({ mesh: dinghy(mats, n), angle: 0 }));
  scene.add(...boats.map((b) => b.mesh));
  function layout(town: Town) {
    const candidates = [];
    for (const [i, cell] of town.cells.entries()) {
      const warp = town.warpOf(i),
        [x, z] = warp(0, 0);
      if (cell.t !== 'water' || cell.rooms.length) {
        continue;
      }
      const d = town.grid[i].neighbors.findIndex((j) => j >= 0 && town.cells[j].t === 'road');
      if (d < 0) continue;
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([a, b]) => warp((a * S) / 2, (b * S) / 2));
      const clearance = corners.map(([ax, az], n) => {
        const [bx, bz] = corners[(n + 1) % 4];
        return Math.abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / Math.hypot(bx - ax, bz - az);
      });
      if (Math.min(...clearance) < 1.15) continue;
      const [a, b] = corners[[2, 1, 0, 3][d]];
      const [c, e] = corners[[3, 2, 1, 0][d]];
      candidates.push({ x, z, angle: Math.atan2(c - a, e - b), rank: hash(i, 89) });
    }
    candidates.sort((a, b) => a.rank - b.rank);
    let used = 0;
    for (const boat of boats) {
      const spot = candidates.find((p) =>
        boats.slice(0, used).every((b) => Math.hypot(b.mesh.position.x - p.x, b.mesh.position.z - p.z) > 7),
      );
      boat.mesh.visible = !!spot;
      if (!spot) continue;
      boat.mesh.position.set(spot.x, waterline, spot.z);
      boat.angle = spot.angle;
      used++;
    }
    return boats.filter((b) => b.mesh.visible).map((b) => b.mesh.position);
  }
  function animate(t: number) {
    boats.forEach(({ mesh, angle }, j) => {
      const u = t * 1.73 + j * 3;
      mesh.position.y = waterline + Math.sin(u) * 0.049;
      mesh.rotation.set(0.045 * Math.cos(u), angle + 0.087 * Math.sin(u * 0.38), 0.062 * Math.sin(u * 1.27), 'YXZ');
    });
  }
  return { layout, animate };
}
