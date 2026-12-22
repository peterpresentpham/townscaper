import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { weathered } from '../render/surfaces';

export type Plant = 'flowers' | 'crown' | 'topiary';
const atlas = new Map<string, THREE.BufferGeometry>();
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, side: THREE.DoubleSide });
material.forceSinglePass = true;
material.onBeforeCompile = (shader) => weathered(shader);
const V = THREE.Vector3;
const tau = Math.PI * 2;

// Build indexed, smoothly shaded botanical shapes once per palette and detail level.
function grow(type: Plant, tone: number, near: boolean) {
  const key = type + tone + near;
  const cached = atlas.get(key);
  if (cached) return cached;
  const parts: THREE.BufferGeometry[] = [];
  function finish(g: THREE.BufferGeometry, hex: string, gradient: (x: number, y: number, z: number) => number) {
    const p = g.getAttribute('position'),
      rgb = new Float32Array(p.count * 3),
      c = new THREE.Color(hex);
    for (let i = 0; i < p.count; i++) {
      const light = gradient(p.getX(i), p.getY(i), p.getZ(i));
      rgb.set([c.r * light, c.g * light, c.b * light], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(g);
    return g;
  }
  function oval(center: THREE.Vector3, size: number[], color: string, detail = near ? 12 : 7) {
    const g = new THREE.SphereGeometry(1, detail, Math.ceil(detail * 0.66));
    finish(g, color, (_, y) => 0.86 + y * 0.22);
    return g.scale(size[0], size[1], size[2]).translate(center.x, center.y, center.z);
  }
  function stem(a: THREE.Vector3, b: THREE.Vector3, r: number, color: string) {
    const dir = b.clone().sub(a),
      mid = a.clone().lerp(b, 0.5);
    const g = new THREE.CylinderGeometry(0.69 * r, r, dir.length(), near ? 10 : 6);
    finish(g, color, () => 1)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.normalize()))
      .translate(mid.x, mid.y, mid.z);
  }
  // The midrib curves upward, with a folded cross-section tapering to a point.
  function leaf(base: THREE.Vector3, dir: THREE.Vector3, width: number, color: string) {
    const rows = near ? 8 : 3,
      cols = near && type === 'flowers' ? 4 : 2;
    const g = new THREE.PlaneGeometry(1, 1, cols, rows);
    const p = g.getAttribute('position');
    finish(g, color, (x, y) => 0.93 - 0.42 * y - 0.34 * Math.abs(x));
    const side = new V(dir.z, 0, -dir.x).normalize();
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        curve = Math.sin(t * Math.PI);
      for (let i = 0; i <= cols; i++) {
        const s = (i / cols) * 2 - 1;
        const point = base
          .clone()
          .addScaledVector(dir, t)
          .addScaledVector(side, s * width * (0.016 + Math.pow(curve, 0.74)));
        point.y += width * curve * (1.06 - 0.44 * Math.abs(s));
        p.setXYZ(j * (cols + 1) + i, point.x, point.y, point.z);
      }
    }
    g.computeVertexNormals();
  }
  if (type === 'flowers') {
    const palette = [
      ['#ff4479', '#ff86ad'],
      ['#fff5cf', '#fffdfa'],
      ['#ff9630', '#ffd447'],
    ][tone];
    for (let j = 0; j < 5; j++) {
      const x = (j - 2) * 0.166;
      const base = new V(x, 0, 0);
      const pos = new V(
        x + 0.014 * Math.cos(j * 3),
        0.16 + 0.044 * Math.cos(j * 2.56),
        0.117 + 0.024 * Math.sin(j * 2),
      );
      stem(base, pos, 0.011, '#317443');
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + j * 0.9;
        leaf(
          base.clone().add(new V(0, 0.019 + i * 0.006, 0.026)),
          new V(Math.cos(a) * 0.132, 0.018 + 0.06 * Math.sin(i * 4 + j), 0.068 + Math.sin(a) * 0.112),
          0.047,
          ['#29734c', '#5ea840', '#378450'][i % 3],
        );
      }
      const normal = new V(0.29 * Math.sin(j * 4), 0.53 + 0.21 * Math.cos(j * 5), 1).normalize();
      const axis = new V(1, 0, 0).cross(normal).normalize();
      const across = normal.clone().cross(axis);
      for (let i = 0; i < 5; i++) {
        const angle = (i * tau) / 5 + j * 1.7;
        const radial = axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(across, Math.sin(angle));
        const center = pos.clone().addScaledVector(radial, 0.043);
        const g = new THREE.SphereGeometry(1, near ? 12 : 6, near ? 8 : 4);
        finish(g, palette[j % 2], (x, _, z) => 0.96 + 0.26 * x + 0.09 * z);
        g.scale(0.044, 0.035, 0.016);
        const frame = new THREE.Matrix4().makeBasis(radial, normal.clone().cross(radial), normal);
        g.rotateY(-0.24).applyMatrix4(frame).translate(center.x, center.y, center.z);
      }
      oval(pos.clone().addScaledVector(normal, 0.016), [0.025, 0.025, 0.025], '#ffbe24');
    }
  } else {
    const small = type === 'topiary';
    const clusters = small ? 5 : 9;
    if (!small) {
      stem(new V(0, 0.19, 0), new V(0.03, 1.63, 0), 0.116, '#824f35');
      for (let b = 0; b < 26; b++) {
        const a = b * 2.4,
          dist = 0.49 + 0.11 * Math.sin(b * 7);
        const root = new V(Math.cos(a) * dist, 0.25, Math.sin(a) * dist);
        for (let l = 0; l < 4; l++) {
          leaf(
            root,
            new V(0.14 * Math.cos(a + l * 1.8), 0.1 + 0.07 * Math.sin(l * 4 + b), 0.14 * Math.sin(a + l * 1.8)),
            0.06,
            l % 2 ? '#399465' : '#70b941',
          );
        }
        if (b % 3 === 0) {
          const tip = root.clone().add(new V(0, 0.173, 0));
          stem(root, tip, 0.009, '#367346');
          for (let l = 0; l < 5; l++) {
            const phi = (l * tau) / 5 + b;
            oval(
              tip.clone().add(new V(0.038 * Math.cos(phi), 0, 0.038 * Math.sin(phi))),
              [0.032, 0.018, 0.032],
              b % 2 ? '#ffe069' : '#fffbe2',
              near ? 9 : 5,
            );
          }
          oval(tip.clone().add(new V(0, 0.015, 0)), [0.023, 0.019, 0.023], '#f39827', near ? 9 : 5);
        }
      }
    }
    for (let i = 0; i < clusters; i++) {
      const a = i * 2.4,
        t = i / (clusters - 1);
      const r = small ? 0.091 * Math.sin(t * Math.PI) : 0.51 * Math.sqrt(1 - t);
      const center = new V(
        r * Math.cos(a),
        small ? 0.72 * t - 0.27 : 1.47 + 0.73 * t + 0.09 * Math.cos(i * 5),
        r * Math.sin(a),
      );
      const size = small ? 0.21 - 0.045 * t : 0.47 - 0.072 * t;
      if (!small) stem(new V(0, 0.74 + t * 0.54, 0), center, 0.062, '#775039');
      const green = ['#206f51', '#348546', '#609e41'][Math.floor(t * 2.99)];
      const core = oval(center, [size, size * 0.98, size], green, near ? 20 : 10);
      const pos = core.getAttribute('position');
      for (let j = 0; j < pos.count; j++) {
        const v = new V().fromBufferAttribute(pos, j).sub(center);
        const bump = 1 + 0.078 * Math.sin(v.x * 14 + i) * Math.cos(v.y * 15) * Math.sin(v.z * 16 + 1);
        v.multiplyScalar(bump).add(center);
        pos.setXYZ(j, v.x, v.y, v.z);
      }
      core.computeVertexNormals();
      const count = near ? (small ? 31 : 67) : 18;
      for (let j = 0; j < count; j++) {
        const y = (2 * (j + 0.5)) / count - 1;
        const phi = j * 2.4 + i,
          ring = Math.sqrt(1 - y * y);
        const out = new V(ring * Math.cos(phi), y, ring * Math.sin(phi));
        if (out.dot(new V(center.x, 0, center.z)) < -0.075 || y < -0.82) continue;
        const root = out
          .clone()
          .multiplyScalar(size * 0.91)
          .add(center);
        const side = new V(-Math.sin(phi), 0, Math.cos(phi));
        const green = ['#5fa939', '#399453', '#87bb36', '#48a24b'][(j + i) % 4];
        for (const sign of [-1, 1]) {
          const vector = out
            .clone()
            .multiplyScalar(size * 0.264)
            .addScaledVector(side, sign * size * 0.35);
          vector.y += size * (0.065 + 0.14 * Math.sin(j));
          leaf(root, vector, size * 0.144, green);
        }
      }
    }
  }
  const merged = mergeGeometries(parts);
  atlas.set(key, merged);
  return merged;
}

export class Foliage extends THREE.Mesh {
  private fine: THREE.BufferGeometry;
  private coarse: THREE.BufferGeometry;
  private size: number;
  constructor(type: Plant, tone: number) {
    const far = grow(type, tone, false);
    super(far, material);
    this.coarse = far;
    this.fine = grow(type, tone, true);
    this.size = type === 'flowers' ? 0.84 : type === 'crown' ? 2 : 1;
    this.castShadow = true;
    this.receiveShadow = true;
  }
  updateDetail(camera: THREE.PerspectiveCamera, height: number, time: number) {
    const distance = this.position.distanceTo(camera.position);
    const diameter = (this.size * height * camera.projectionMatrix.elements[5]) / (2 * Math.max(0.1, distance));
    const last = this.geometry;
    if (diameter > 78) this.geometry = this.fine;
    if (diameter < 61) this.geometry = this.coarse;
    this.rotation.z = 0.016 * Math.sin(1.6 * time + this.position.x + 0.7 * this.position.z);
    return this.geometry !== last;
  }
}
