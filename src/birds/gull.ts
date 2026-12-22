import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../render/kit';

const white = '#fffdf2',
  silver = '#a0b6c6',
  ink = '#223349',
  gold = '#ffa32d';
const sides = [-1, 1];

// Local +Z is the bill direction. The head pivots independently of the wings.
function plumage(detail: boolean) {
  const pieces: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, color: string) => {
    const c = new THREE.Color(color);
    const rgb = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    pieces.push(g);
    return g;
  };
  function oval(color: string, center: Vec3, radii: Vec3, rot: Vec3 = [0, 0, 0], fine = false) {
    const segments = detail ? (fine ? 36 : 18) : 8;
    const g = new THREE.SphereGeometry(1, segments, segments / 2)
      .scale(...radii)
      .rotateX(rot[0])
      .rotateY(rot[1])
      .rotateZ(rot[2])
      .translate(...center);
    return add(g, color);
  }
  const finish = () => mergeGeometries(pieces.splice(0));
  // Taper the stern and lift the tail above the belly.
  const breast = oval(white, [0, 0, 0], [0.105, 0.113, 0.253], undefined, true);
  const pos = breast.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    pos.setXYZ(i, pos.getX(i) * (1 + z * 1.43), pos.getY(i) * (1 + z * 1.26) + z * z * 1.1, z);
  }
  breast.computeVertexNormals();
  oval(silver, [0, 0.063, -0.043], [0.098, 0.056, 0.181], [0.12, 0, 0], true);
  const feathers = detail ? 3 : 1;
  for (let i = -feathers; i <= feathers; i++) {
    const spread = i / feathers;
    oval(
      i % 2 ? '#e3ebee' : white,
      [0.056 * spread, 0.057, -0.239],
      [detail ? 0.026 : 0.04, 0.012, 0.126],
      [0.105, -spread * 0.27, 0],
    );
  }
  const body = finish();
  oval(white, [0, 0, 0], [0.098, 0.103, 0.107], undefined, true);
  oval(gold, [0, -0.012, 0.123], [0.035, 0.024, 0.074], [0.05, 0, 0]);
  oval('#f78a23', [0, -0.029, 0.125], [0.03, 0.012, 0.062]);
  if (detail) {
    oval('#dc522d', [0, -0.028, 0.17], [0.014, 0.007, 0.01]);
    oval('#8e4724', [0, -0.026, 0.128], [0.032, 0.003, 0.059]);
  }
  for (const s of sides) {
    if (detail) oval('#f9ad40', [s * 0.083, 0.012, 0.045], [0.016, 0.021, 0.021]);
    oval('#172431', [s * 0.088, 0.013, 0.046], [0.015, 0.017, 0.017]);
    if (detail) oval('#ffffff', [s * 0.101, 0.019, 0.049], [0.004, 0.004, 0.004]);
  }
  const head = finish();
  // Smooth airfoil sections from shoulder to wrist, then swept black primaries.
  for (const s of sides) {
    const span = detail ? 80 : 20,
      around = detail ? 18 : 8;
    const g = new THREE.BufferGeometry();
    const xyz = [],
      indices = [],
      rgb = [];
    for (let i = 0; i <= span; i++) {
      const u = i / span;
      const tip = THREE.MathUtils.smoothstep(u, 0.52, 1);
      const chord =
        0.107 * (1 + 0.085 * Math.sin(u * Math.PI * 2) - 0.24 * tip - 0.76 * THREE.MathUtils.smoothstep(u, 0.78, 1));
      const axis = 0.065 * Math.sin(u * Math.PI) - 0.115 * tip;
      for (let j = 0; j < around; j++) {
        const a = (j * Math.PI * 2) / around;
        const edge = Math.cos(a),
          underside = Math.sin(a) < 0;
        const vane = Math.pow(Math.abs(Math.sin(12 * Math.PI * u)), 6);
        const notch = detail
          ? (0.008 + 0.017 * tip) * vane * Math.max(-edge, 0) * (1 - THREE.MathUtils.smoothstep(u, 0.92, 1))
          : 0;
        xyz.push(
          s * (0.058 + 0.666 * u),
          0.044 + 0.086 * Math.sin(u * 3.6) + (0.029 * Math.sin(a) - 0.012 * edge * edge) * (1 - u),
          axis + chord * edge + notch,
        );
        const primary = u > 0.74 + 0.086 * edge;
        const color = primary
          ? u > 0.964 || (edge < -0.65 && u < 0.81)
            ? white
            : ink
          : edge < -0.58 || underside
            ? '#f4f6ee'
            : edge < -0.21
              ? '#7e98ae'
              : silver;
        rgb.push(...new THREE.Color(color).multiplyScalar(1 - vane * 0.17 * Math.max(0, -edge)).toArray());
        if (i < span) {
          const b = i * around + j,
            c = i * around + ((j + 1) % around);
          if (s === 1) indices.push(b, b + around, c, c, b + around, c + around);
          else indices.push(b, c, b + around, c, c + around, b + around);
        }
      }
    }
    g.setIndex(indices);
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((xyz.length / 3) * 2), 2));
    g.computeVertexNormals();
    pieces.push(g);
  }
  const wingCount = pieces.reduce((n, g) => n + g.attributes.position.count, 0);
  for (const s of sides) {
    oval(gold, [s * 0.042, -0.119, -0.008], [0.011, 0.068, 0.011], [0.06, 0, 0]);
    oval('#f98e27', [s * 0.042, -0.181, 0.008], [0.025, 0.009, 0.041]);
    if (detail)
      for (const toe of [-1, 0, 1])
        oval(gold, [s * 0.042 + toe * 0.013, -0.181, 0.032], [0.007, 0.008, 0.023], [0, toe * 0.35, 0]);
  }
  const wings = finish();
  // Blend shoulder and wrist separately so tips trail on the upstroke.
  const poses = ['up', 'down', 'flex', 'rest'].map((pose) => {
    const g = wings.clone(),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (i >= wingCount) {
        if (pose !== 'rest') p.setXYZ(i, x, y * 0.33 + 0.013, z * 0.25 + y * 0.9);
        continue;
      }
      const u = THREE.MathUtils.clamp((Math.abs(x) - 0.058) / 0.666, 0, 1);
      if (pose === 'rest') {
        const axis = 0.065 * Math.sin(u * Math.PI) - 0.115 * THREE.MathUtils.smoothstep(u, 0.52, 1);
        p.setXYZ(
          i,
          Math.sign(x) * (0.093 - 0.077 * u * u + 0.28 * (y - 0.06)),
          0.038 + (z - axis) * 0.68 + 0.028 * u,
          0.116 - 0.462 * u,
        );
      } else {
        const angle = pose === 'up' ? 1.05 : pose === 'down' ? -0.79 : 0;
        const bend = pose === 'flex' ? -1.06 : angle * 0.35;
        const shoulder = Math.min(0.32, u * 0.666),
          wrist = Math.max(0, u * 0.666 - 0.32);
        p.setXYZ(
          i,
          Math.sign(x) * (0.058 + shoulder * Math.cos(angle) + wrist * Math.cos(angle + bend)),
          y + shoulder * Math.sin(angle) + wrist * Math.sin(angle + bend),
          z - 0.035 * u * Math.abs(angle),
        );
      }
    }
    g.computeVertexNormals();
    return g;
  });
  // Feet trail behind the body during a glide.
  for (let i = wingCount; i < wings.attributes.position.count; i++) {
    const p = wings.attributes.position;
    p.setXYZ(i, p.getX(i), p.getY(i) * 0.33 + 0.013, p.getZ(i) * 0.25 + p.getY(i) * 0.9);
  }
  wings.computeVertexNormals();
  for (const name of ['position', 'normal'] as const)
    wings.morphAttributes[name] = poses.map((g) => g.attributes[name]);
  return { body, head, wings };
}

export function gullBatch(scene: THREE.Scene, count: number, detail: boolean) {
  const geometry = plumage(detail);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: THREE.DoubleSide });
  const parts = [geometry.body, geometry.head, geometry.wings].map((g) => {
    const part = new THREE.InstancedMesh(g, material, count);
    part.frustumCulled = false;
    part.receiveShadow = true;
    part.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(part);
    return part;
  });
  const [body, head, wings] = parts;
  const morph = new THREE.Mesh(geometry.wings, material);
  const root = new THREE.Object3D(),
    neck = new THREE.Object3D();
  let used = 0;
  function add(
    position: THREE.Vector3,
    rotation: THREE.Euler,
    size: number,
    stroke: number,
    flex: number,
    fold: number,
    turn: number,
  ) {
    root.position.copy(position);
    root.rotation.copy(rotation);
    root.scale.setScalar(size);
    root.updateMatrix();
    body.setMatrixAt(used, root.matrix);
    wings.setMatrixAt(used, root.matrix);
    neck.position.set(0, 0.117, 0.163);
    neck.rotation.set(-0.06, turn, 0);
    neck.updateMatrix();
    head.setMatrixAt(used, neck.matrix.premultiply(root.matrix));
    const weights = morph.morphTargetInfluences!;
    const swing = (1 - fold) * (1 - flex);
    weights[0] = Math.max(0, stroke) * swing;
    weights[1] = Math.max(0, -stroke) * swing;
    weights[2] = flex * (1 - fold);
    weights[3] = fold;
    wings.setMorphAt(used++, morph);
  }
  function flush() {
    for (const part of parts) {
      part.visible = used > 0;
      part.count = used;
      if (used) part.instanceMatrix.needsUpdate = true;
    }
    if (used && wings.morphTexture) wings.morphTexture.needsUpdate = true;
    used = 0;
  }
  // Allocate the per-instance blend weights before either LOD changes its draw count.
  wings.setMorphAt(0, morph);
  return { add, flush };
}
