import * as THREE from 'three';
import { Kit, type Materials } from '../render/kit';
import { Surface } from '../render/surfaces';

const RIBS = 8,
  RADIUS = 0.62,
  /** How far the rim hangs below the top. */
  DROP = 0.26;

/** An open umbrella. Its handle ends at the origin. */
export function buildUmbrella(mats: Materials, tone: string) {
  const k = new Kit(410),
    high = 0.92;
  // Cloth stretched from rib to rib: it sags between them, so its rim is scalloped.
  const rings = 5,
    around = RIBS * 6,
    points: number[] = [];
  const at = (ring: number, n: number) => {
    const u = ring / rings,
      turn = (n / around) * 2 * Math.PI,
      between = Math.abs(Math.sin((RIBS * turn) / 2)),
      r = RADIUS * u * (1 - 0.09 * u * between);
    return [r * Math.cos(turn), high - DROP * u ** 1.9 + 0.035 * u * between, r * Math.sin(turn)];
  };
  for (let ring = 0; ring < rings; ring++)
    for (let n = 0; n < around; n++) {
      const [a, b, c, d] = [at(ring, n), at(ring + 1, n), at(ring + 1, n + 1), at(ring, n + 1)];
      points.push(...a, ...c, ...b, ...a, ...d, ...c);
    }
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  k.add(cloth, tone, { jitter: 0 });
  // Seen from below as well.
  const inside = cloth.clone(),
    corners = inside.attributes.position.array as Float32Array;
  for (let i = 0; i < corners.length; i += 9)
    for (let j = 0; j < 3; j++) [corners[i + 3 + j], corners[i + 6 + j]] = [corners[i + 6 + j], corners[i + 3 + j]];
  k.add(inside, '#2b2f38', { jitter: 0, p: [0, -0.006, 0] });
  k.rod([0, -0.04, 0], [0, high + 0.09, 0], 0.012, '#3a2a20', { surface: Surface.Gloss });
  k.add(new THREE.TorusGeometry(0.045, 0.013, 6, 12, Math.PI), '#7a4a2e', {
    p: [0.045, -0.04, 0],
    r: [Math.PI, 0, 0],
    jitter: 0,
  });
  const umbrella = k.build(mats);
  for (const mesh of umbrella.children) mesh.castShadow = mesh.receiveShadow = false;
  return umbrella;
}
