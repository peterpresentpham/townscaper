import { createServer } from 'vite';
import * as THREE from 'three';
import assert from 'node:assert/strict';

// Load the same TypeScript and modules as the browser, with no WebGL context.
const vite = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  configFile: false,
});
try {
  const { Town, S, N } = await vite.ssrLoadModule('/src/core/town.ts');
  const { Kit, makeMaterials } = await vite.ssrLoadModule('/src/render/kit.ts');
  const { floorLayout } = await vite.ssrLoadModule('/src/building/facadeLayout.ts');
  const { piercedWall, insert } = await vite.ssrLoadModule('/src/building/openings.ts');
  const { Surface } = await vite.ssrLoadModule('/src/render/surfaces.ts');
  const { FacadeDetail, DetailCache } = await vite.ssrLoadModule('/src/building/facadeDetail.ts');
  const mats = makeMaterials();
  const ray = new THREE.Raycaster();
  let checks = 0;
  for (const irregular of [true, false]) {
    const town = new Town();
    town.irregular = irregular;
    for (let i = 0; i < N * N; i++) {
      town.build(i, 0, 1);
      town.build(i, 1, 2);
      const first = floorLayout(town, i, 1);
      town.build(i, 2, 3);
      assert.deepEqual(first, floorLayout(town, i, 1));
      const warp = town.warpOf(i);
      const faces = floorLayout(town, i, 0);
      assert.equal(faces.filter((f) => f.entrance).length, 1);
      for (const face of [...faces, ...first]) {
        assert(face.openings.includes(face.accent));
        for (const o of face.openings) {
          assert(Math.abs(o.x) + o.width / 2 + 0.11 < S / 2);
          assert(o.y + o.height + (o.door ? o.width / 2 : 0) < (o.door ? 2.55 : 2.1));
        }
      }
      // Sample every entrance, including the most skewed quads, in the physically
      // warped geometry. A ray through the opening must reach a recessed face.
      const face = faces.find((f) => f.entrance);
      const kit = new Kit(i, warp);
      const angle = (face.d * Math.PI) / 2,
        c = Math.cos(angle),
        s = Math.sin(angle);
      kit.at([(s * S) / 2, 0, (c * S) / 2], angle, () => {
        piercedWall(kit, face, 2.55, '#fff', () => {});
        for (const o of face.openings)
          kit.at([o.x, o.y, 0], 0, () => {
            insert(kit, o, 0.14);
          });
      });
      const mesh = kit.build(mats).children[0];
      const sample = (u, y) => {
        const point = (depth) => {
          const [x, z] = warp(u * c + (S / 2 + depth) * s, (S / 2 + depth) * c - u * s);
          return new THREE.Vector3(x, y, z);
        };
        const a = point(1),
          b = point(0);
        ray.set(a, b.clone().sub(a).normalize());
        const hit = ray.intersectObject(mesh)[0];
        assert(hit, 'A gap in the wall at ' + i);
        checks++;
        return { depth: hit.distance - a.distanceTo(b), kind: mesh.geometry.attributes.pattern.getZ(hit.face.a) };
      };
      for (const o of face.openings) {
        const hit = sample(o.x + 0.12, o.y + 0.27);
        assert(hit.depth > 0.005, 'The old wall occludes the insert at ' + i);
        if (!o.door) assert([Surface.Glass, Surface.LitGlass].includes(hit.kind));
        else assert(sample(o.x + 0.1, o.y + o.height + 0.25).depth > 0);
        assert.equal(sample(o.x + o.width / 2 + 0.16, o.y + 0.27).kind, Surface.Lime);
      }
      mesh.geometry.dispose();
      town.cells[i] = { t: 'land', rooms: [] };
    }
    town.build(89, 0, 1);
    const next = town.near(89, 0);
    town.build(next, 0, 2);
    assert(!floorLayout(town, 89, 0).some((f) => f.d === 0));
    const cache = new DetailCache();
    const views = [];
    let disposed = 0;
    for (let i = 0; i < 16; i++) {
      const detail = new FacadeDetail(town.warpOf(i), 0.14);
      detail.add(floorLayout(town, i, 0)[0], 0);
      detail.near = () => true;
      views.push({ detail, group: new THREE.Group() });
    }
    const camera = new THREE.PerspectiveCamera();
    cache.update(camera, views, mats, 1280, 720);
    for (const { detail } of views) {
      detail.mesh.geometry.addEventListener('dispose', () => disposed++);
      detail.near = () => false;
    }
    cache.update(camera, views, mats, 1280, 720);
    assert.equal(cache.cached, 12);
    assert.equal(disposed, 4);
    for (const { detail } of views) cache.release(detail);
    assert.equal(cache.cached, 0);
    assert.equal(disposed, 16);
  }
  console.log(checks, 'warped wall, arch and glazing ray checks passed. Both grids, anchors and cache passed.');
} finally {
  await vite.close();
}
