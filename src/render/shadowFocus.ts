import * as THREE from 'three';

// Bound both the town and the visible receiver volume in light space.
// Intersecting their bounds keeps off-screen casters that can shadow visible walls.
export function shadowFocus(
  sun: THREE.DirectionalLight,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
) {
  const light = sun.shadow.camera;
  const townBox = new THREE.Box3(),
    visible = new THREE.Box3(),
    p = new THREE.Vector3();
  const rays = Array.from({ length: 4 }, () => new THREE.Vector3());
  const previous = new THREE.Matrix4();
  let ceiling = 0,
    dirty = true;
  function rebuild(groups: THREE.Group[], height: number) {
    light.position.copy(sun.position);
    light.lookAt(0, 0, 0);
    light.updateMatrixWorld();
    townBox.makeEmpty();
    ceiling = height;
    for (const group of groups)
      for (const child of group.children) {
        if (!(child instanceof THREE.Mesh)) continue;
        const g = child.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        child.updateMatrix();
        townBox.union(g.boundingBox.clone().applyMatrix4(child.matrix).applyMatrix4(light.matrixWorldInverse));
      }
    dirty = true;
  }
  function focus() {
    camera.updateMatrixWorld();
    if (!dirty && previous.equals(camera.matrixWorld)) return;
    dirty = false;
    previous.copy(camera.matrixWorld);
    visible.makeEmpty();
    // Clip view rays to the range of elevations actually occupied by geometry.
    for (let i = 0; i < 4; i++) {
      const dir = rays[i]
        .set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0.5)
        .unproject(camera)
        .sub(camera.position)
        .normalize();
      for (const y of [-1.6, ceiling]) {
        const t = (y - camera.position.y) / dir.y;
        if (t > 0 && Number.isFinite(t))
          visible.expandByPoint(p.copy(camera.position).addScaledVector(dir, t).applyMatrix4(light.matrixWorldInverse));
      }
    }
    visible.expandByPoint(p.copy(camera.position).applyMatrix4(light.matrixWorldInverse));
    if (rays.some((v) => v.y >= 0)) visible.copy(townBox);
    const x0 = Math.max(townBox.min.x, visible.min.x),
      x1 = Math.min(townBox.max.x, visible.max.x);
    const y0 = Math.max(townBox.min.y, visible.min.y),
      y1 = Math.min(townBox.max.y, visible.max.y);
    if (x0 > x1 || y0 > y1) return;
    const extent = Math.max(10, Math.ceil(Math.max(x1 - x0, y1 - y0) + 4));
    const x = Math.round((x0 + x1) * 2) / 4,
      y = Math.round((y0 + y1) * 2) / 4;
    if (light.left === x - extent / 2 && light.top === y + extent / 2) return;
    light.left = x - extent / 2;
    light.right = x + extent / 2;
    light.top = y + extent / 2;
    light.bottom = y - extent / 2;
    light.updateProjectionMatrix();
    sun.shadow.normalBias = Math.min(0.024, extent * 0.00042);
    sun.shadow.bias = -Math.min(0.0004, extent * 0.000003);
    sun.shadow.radius = 1.65;
    renderer.shadowMap.needsUpdate = true;
  }
  return { rebuild, focus };
}
