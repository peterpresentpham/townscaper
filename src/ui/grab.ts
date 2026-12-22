import * as THREE from 'three';

export type Spot = { clientX: number; clientY: number };
/** What the pointer is on. `solid` is false for the open sea. */
export type Surface = { point: THREE.Vector3; wall: boolean; solid: boolean };

/** Rays flatter than this slide too fast over the ground, so they drag upright instead. */
const FLAT_RAY = 0.25;
/** Looking down more steeply than this, a wall is too edge-on to drag along. */
const STEEP_VIEW = 0.9;
/** Longest reach of a drag, in world units. Beyond it the pointer is nearly on the horizon. */
const REACH = 600;

/** Drags the world like a sheet of paper: the grabbed point stays under the pointer. */
export function grabber(camera: THREE.PerspectiveCamera) {
  const plane = new THREE.Plane(),
    held = new THREE.Vector3(),
    now = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  let holding = false;

  function reach(e: Spot) {
    camera.updateMatrixWorld();
    pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
    ray.setFromCamera(pointer, camera);
    return !!ray.ray.intersectPlane(plane, now) && now.distanceTo(camera.position) < REACH;
  }

  return {
    get holding() {
      return holding;
    },
    /** Walls drag up and down, everything else drags across the ground. */
    start(e: Spot, surface: Surface) {
      camera.updateMatrixWorld();
      camera.getWorldDirection(normal);
      const steep = Math.abs(normal.y) > STEEP_VIEW;
      const flat = camera.position.y - surface.point.y < FLAT_RAY * camera.position.distanceTo(surface.point);
      if (!steep && (surface.wall || flat)) normal.setY(0).normalize();
      else normal.set(0, 1, 0);
      plane.setFromNormalAndCoplanarPoint(normal, surface.point);
      holding = reach(e);
      held.copy(now);
    },
    /** How far the camera has to move to bring the held point back under the pointer. */
    pull(e: Spot, out: THREE.Vector3) {
      return holding && reach(e) ? out.subVectors(held, now) : out.set(0, 0, 0);
    },
    /** Hold whatever is under the pointer now, after a move was cut short. */
    regrab(e: Spot) {
      if (reach(e)) held.copy(now);
    },
    stop() {
      holding = false;
    },
  };
}
