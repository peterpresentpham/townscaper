import * as THREE from 'three';
import { Kit, type Materials } from '../render/kit';
import type { Piece } from '../render/piece';
import { Surface } from '../render/surfaces';
import type { FaceLayout, Opening } from './facadeLayout';
import { shade } from './paint';

type Anchor = {
  face: FaceLayout;
  opening: Opening;
  y: number;
  left: THREE.Vector3;
  right: THREE.Vector3;
};

/** Round windows have neither handle nor hinges, so there is nothing to add up close. */
const isPlain = (o: Opening) => !o.door && o.shape === 'round';
const hardware = new Map<string, Piece>();
function hardwareFor(o: Opening, ratio: number) {
  const key = [o.door, o.shape, o.shutters, o.width, o.paint, ratio].join('/');
  let parts = hardware.get(key);
  if (!parts) {
    parts = Kit.template((k) => trim(k, o, ratio));
    hardware.set(key, parts);
  }
  return parts;
}
function trim(k: Kit, o: Opening, ratio: number) {
  if (o.door) {
    k.add(new THREE.SphereGeometry(0.047, 20, 14), '#efae46', { p: [0.32, 0.66, -0.03] });
    k.box(0.015, 0.035, 0.009, [0.32, 0.59, -0.03], '#493735');
    for (const y of [0.25, 1.08]) k.box(0.051, 0.112, 0.056, [-0.406, y, -0.055], '#27364a');
    k.box(0.23, 0.084, 0.018, [0, 0.948, -0.042], '#d9994c');
    k.box(0.179, 0.023, 0.01, [0, 0.943, -0.03], '#483642');
    return;
  }
  // Keep fine hardware independent of the structural glazing and frame.
  const z = -o.width * ratio;
  k.box(0.025, 0.081, 0.012, [0, 0.333, z + 0.041], '#af7039');
  k.beam(0.066, 0.014, 0.019, [0.024, 0.346, z + 0.056], '#ffcd73', 0.004);
  if (o.shape === 'square') k.box(0.697, 0.016, 0.024, [0, 0.813, 0.045], '#fff4dc');
  if (o.shutters) {
    for (const s of [-1, 1]) {
      for (let n = 0; n < 7; n++)
        k.box(0.161, 0.072, 0.022, [s * 0.457, 0.102 + n * 0.092, 0.073], shade(o.paint, 1.18), {
          r: [-0.32, 0, 0],
          surface: Surface.Gloss,
        });
      for (const h of [0.113, 0.641]) k.box(0.039, 0.07, 0.036, [s * 0.353, h, 0.061], '#21394a');
    }
  }
}

export class FacadeDetail {
  private anchors: Anchor[] = [];
  mesh?: THREE.Mesh;
  constructor(private ratio: number) {}
  add(face: FaceLayout, y: number) {
    for (const opening of face.openings) {
      if (isPlain(opening) && !(face.accent === opening && face.balcony)) continue;
      const point = (u: number) => {
        const [x, z] = face.frame.place(u, 0);
        return new THREE.Vector3(x, y + opening.y + opening.height / 2, z);
      };
      this.anchors.push({
        face,
        opening,
        y,
        left: point(opening.x - opening.width / 2),
        right: point(opening.x + opening.width / 2),
      });
    }
  }
  // Project both endpoints, so narrow and foreshortened walls remain cheap.
  near(projection: THREE.Matrix4, width: number, height: number) {
    const limit = this.mesh?.visible ? 70 : 90;
    for (const { left, right } of this.anchors) {
      a.copy(left).applyMatrix4(projection);
      b.copy(right).applyMatrix4(projection);
      if (a.z > 1 || b.z > 1 || a.z < -1 || b.z < -1) continue;
      if (
        Math.min(a.x, b.x) > 1.3 ||
        Math.max(a.x, b.x) < -1.3 ||
        Math.min(a.y, b.y) > 1.6 ||
        Math.max(a.y, b.y) < -1.6
      )
        continue;
      const dx = (b.x - a.x) * width,
        dy = (b.y - a.y) * height;
      if (dx * dx + dy * dy > 4 * limit * limit) return true;
    }
    return false;
  }
  make(mats: Materials) {
    const k = new Kit(41);
    for (const { face, opening: o, y } of this.anchors) {
      k.on(face.frame.place, y, () => {
        if (!isPlain(o)) k.at([o.x, o.y, 0], 0, () => k.stamp(hardwareFor(o, this.ratio)));
        if (face.accent === o && face.balcony) {
          const middle = (face.from + face.to) / 2;
          for (let j = -4; j <= 4; j++)
            k.box(0.05, 0.041, 0.05, [middle + (j * face.balconyWidth) / 8, 0.744, 0.43], '#ad7647');
        }
      });
    }
    const mesh = k.build(mats).children[0] as THREE.Mesh;
    mesh.castShadow = false;
    return mesh;
  }
}
const a = new THREE.Vector3(),
  b = new THREE.Vector3();

// One optional batch per cell. Evict hidden batches only, never rebuild the town on zoom.
export class DetailCache {
  private idle = new Set<FacadeDetail>();
  private projection = new THREE.Matrix4();
  transitions = 0;
  builds = 0;
  get cached() {
    return this.idle.size;
  }
  release(detail?: FacadeDetail) {
    if (!detail?.mesh) return;
    this.idle.delete(detail);
    detail.mesh.removeFromParent();
    detail.mesh.geometry.dispose();
    detail.mesh = undefined;
  }
  update(
    camera: THREE.PerspectiveCamera,
    views: { detail?: FacadeDetail; group: THREE.Group }[],
    mats: Materials,
    width: number,
    height: number,
  ) {
    this.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const { detail, group } of views) {
      if (!detail) continue;
      const visible = detail.near(this.projection, width, height);
      if (visible === !!detail.mesh?.visible) continue;
      this.transitions++;
      if (visible) {
        if (!detail.mesh) {
          detail.mesh = detail.make(mats);
          this.builds++;
          group.add(detail.mesh);
        }
        detail.mesh.visible = true;
        this.idle.delete(detail);
      } else if (detail.mesh) {
        detail.mesh.visible = false;
        this.idle.add(detail);
      }
    }
    while (this.idle.size > 12) this.release(this.idle.values().next().value);
  }
}
