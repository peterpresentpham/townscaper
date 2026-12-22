import type { Pt } from './grid';
import type { Town } from './town';

export type Post = { point: Pt; floor: number; base: number; arms: Pt[] };
type Joint = {
  point: Pt;
  owners: number[];
  edges: Set<Joint>;
  corner: boolean;
  distance: number;
};

// A vertex is shared by all incident cells, including three- and five-way
// junctions. Only the exposed perimeter participates in span measurement.
export function planSupports(town: Town): Post[] {
  const layers = new Map<number, Map<number[], Joint>>();
  town.cells.forEach((cell, i) => {
    cell.rooms.forEach((room, f) => {
      if (!f || room === null || town.has(i, f - 1)) return;
      let layer = layers.get(f);
      if (!layer) {
        layer = new Map();
        layers.set(f, layer);
      }
      const face = town.grid[i];
      const joint = (k: number) => {
        const owners = face.corners[k];
        let node = layer.get(owners);
        if (!node) {
          node = { owners, point: face.vertices[k], edges: new Set(), corner: false, distance: Infinity };
          layer.set(owners, node);
        }
        return node;
      };
      const open = face.neighbors.map((n) => !town.has(n, f));
      for (let k = 0; k < 4; k++) {
        // Winding starts at the back left. Grid directions start at +Z.
        if (!open[[2, 1, 0, 3][k]]) continue;
        const a = joint(k),
          b = joint((k + 1) % 4);
        a.edges.add(b);
        b.edges.add(a);
        if (open[[3, 2, 1, 0][k]]) a.corner = true;
      }
    });
  });
  const posts: Post[] = [];
  for (const [floor, layer] of layers) {
    const queue: Joint[] = [];
    const anchor = (node: Joint) => {
      node.distance = 0;
      queue.push(node);
    };
    const place = (node: Joint) => {
      // Stop at the nearest lower roof or quay instead of crossing another room.
      let base = floor - 1;
      while (base > 0 && !node.owners.some((i) => town.has(i, base - 1))) base--;
      if (!base && node.owners.every((i) => town.cells[i].t === 'water')) base = -1;
      posts.push({ floor, base, point: node.point, arms: Array.from(node.edges, (e) => e.point) });
      anchor(node);
    };
    for (const node of layer.values()) {
      if (node.owners.some((i) => town.has(i, floor - 1))) anchor(node);
      else if (node.corner) place(node);
    }
    // Nearest bearing along the rim. Add a midpoint only beyond six cells.
    // Skip closed inner courtyards with no exposed corners.
    while (queue.length) {
      for (const node of queue)
        for (const neighbor of node.edges) {
          if (neighbor.distance <= node.distance + 1) continue;
          neighbor.distance = node.distance + 1;
          queue.push(neighbor);
        }
      queue.length = 0;
      let far: Joint | undefined;
      for (const node of layer.values()) {
        if (Number.isFinite(node.distance) && node.distance > 3 && node.distance > (far?.distance ?? 0)) far = node;
      }
      if (far) place(far);
    }
  }
  return posts;
}
