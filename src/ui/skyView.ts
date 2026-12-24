import * as THREE from 'three';
import type { Wonder } from '../environment/wonders';
import { seaEye } from './cameraRig';

/** How far the view looks up, in radians: the horizon stays near the lower edge of the picture. */
const LOOK_UP = THREE.MathUtils.degToRad(8);
/** Distance from the middle of the town. A phone held upright would need far more to fit all of it. */
const NEAREST = 45,
  FARTHEST = 95;
/** The turning point may not come closer to the camera than this. */
const CLOSEST = 8;
/** How far the houses keep from the middle of the picture, as a share of the way to its edge. */
const EDGE = 0.36;
/** Snow and storms fill the whole sky and are best seen over the roofs, so there the town takes half the picture. */
const EVERYWHERE: readonly Wonder[] = ['snow', 'storm'];
/** Distance kept to a house that the camera stands beside. */
const BESIDE = 4;
/** Radius of a rainbow in radians, and the height above the sea at which its foot is looked for. */
const BOW = 0.66,
  FOOT = 0.17;

/** Bearing at which the foot of the rainbow stands, on the side nearest to where the camera `faces`. */
function bowFoot(sun: THREE.Vector3, faces: number) {
  const opposite = Math.atan2(-sun.z, -sun.x),
    up = Math.asin(sun.y),
    cos = (Math.cos(BOW) + Math.sin(up) * Math.sin(FOOT)) / (Math.cos(up) * Math.cos(FOOT)),
    aside = Math.acos(Math.min(1, cos));
  return opposite + (Math.sin(faces - opposite) < 0 ? -aside : aside);
}

/** Which way to look for a wonder. */
export function bearingOf(
  what: Wonder,
  faces: number,
  sky: { aurora: THREE.Vector2; lens: number; sun: THREE.Vector3 },
) {
  // Before the lights begin they have no place yet: they will appear where the player looks.
  if (what === 'aurora' && sky.aurora.x > 0) return sky.aurora.y;
  if (what === 'galaxy') return sky.lens;
  if (what === 'rainbow' && sky.sun.y > 0) return bowFoot(sky.sun, faces);
  return faces;
}

/** Which side of the picture the town should take, from -1, left, to 1, right. 0 is either. */
export function townSide(what: Wonder, bearing: number, sun: THREE.Vector3) {
  // A rainbow leans over from its foot. The town goes to the other side, under the open sky.
  return what === 'rainbow' && sun.y > 0 ? Math.sign(Math.sin(bearing - Math.atan2(-sun.z, -sun.x))) : 0;
}

/**
 * A place low over the water that looks past the town: the houses stand at one edge of the picture, and the sky in
 * the middle is free. `holds` tells whether the camera may turn round a point from so far away.
 */
export function skyView(
  camera: THREE.PerspectiveCamera,
  houses: THREE.Box3[],
  what: Wonder,
  bearing: number,
  side: number,
  holds: (target: THREE.Vector3, distance: number) => boolean,
) {
  const town = new THREE.Box3();
  for (const house of houses) town.union(house);
  const middle = town.isEmpty() ? new THREE.Vector3() : town.getCenter(new THREE.Vector3()),
    size = town.getSize(new THREE.Vector3()),
    radius = Math.hypot(size.x, size.z) / 2,
    half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
  const back = Math.max(radius + 12, THREE.MathUtils.clamp(radius + (0.8 * radius) / half, NEAREST, FARTHEST));
  const way = new THREE.Vector3(Math.cos(bearing), 0, Math.sin(bearing)),
    right = new THREE.Vector3(-way.z, 0, way.x);
  // The view may not turn round a point above the roofs, so a low town takes a nearer one.
  const reach = THREE.MathUtils.clamp((size.y - 0.5) / Math.tan(LOOK_UP), CLOSEST, back);
  const edge = EVERYWHERE.includes(what) ? 0 : EDGE;
  /** Corners of the houses: how far along the view, and how far to the right. */
  const corners = houses.flatMap(({ min, max }) =>
    [min.x, max.x].flatMap((x) =>
      [min.z, max.z].map((z) => {
        const [dx, dz] = [x - middle.x, z - middle.z];
        return [dx * way.x + dz * way.z, dx * right.x + dz * right.z];
      }),
    ),
  );
  /** The view from `along`, just so far aside that the houses ahead keep to the edge at `hand`. */
  function from(along: number, hand: number) {
    const ahead = corners.filter(([a]) => a > along - BESIDE).map(([a, r]) => hand * r - edge * half * (a - along)),
      aside = hand * Math.min(0, ...ahead.map((v) => v - BESIDE));
    const eye = middle.clone().setY(seaEye).addScaledVector(way, along).addScaledVector(right, aside);
    const target = eye.clone().addScaledVector(way, reach);
    target.y += reach * Math.tan(LOOK_UP);
    return { eye, target, aside: Math.abs(aside) };
  }
  // A wide town leaves no room beside it. Then go forward along it, until there is nothing ahead but the sea.
  const hands = side ? [side] : [-1, 1];
  for (let along = -back; along < radius + 2 * BESIDE; along += 2) {
    const views = hands.map((hand) => from(along, hand)).filter(({ target }) => holds(target, reach));
    if (views.length) return views.reduce((a, b) => (b.aside < a.aside ? b : a));
  }
  return from(radius + BESIDE, 1);
}
