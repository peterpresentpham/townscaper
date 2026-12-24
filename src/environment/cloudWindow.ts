import * as THREE from 'three';
import { createPicture, drawStrip, type CloudPicture } from './cloudPictures';

/** Pixels of the picture: only of the part of the sky that is in view. */
const PICTURE = { width: 2048, height: 768 };
/** Seconds between two pictures. The shorter, the less the wind has to stretch them. */
const SPAN = 1.4;
const PIECES = 84;
/** A slow computer may fall behind, but never draws more strips than this in one frame. */
const MOST = 3;
/** After a quick turn there is no such picture yet. The first one is drawn and faded in this much faster. */
const RUSH = { draw: 2, fade: 6 };
/** How far a picture reaches beyond the view on every side, as a share of it, so that the view can turn a little. */
const MARGIN = 0.16;
/** A picture older than this many seconds no longer fits, for instance after the camera looked down for long. */
const STALE = 6;

const { clamp } = THREE.MathUtils;
/** How far up in the picture of the whole sky a height above the horizon lies. See `cloudSpot` in skyColour.ts. */
const rowOf = (degrees: number) => degrees / (degrees + 60) / 0.6;

/**
 * The clouds in view, sharper than in the picture of the whole sky and drawn anew every moment. So they hardly
 * have to be moved about in between. Where the view turns faster than this can follow, the whole sky shows.
 *
 * It must always show the very same sky as the big pictures, only sharper. Whenever it had newer weather than they,
 * a turn of the view uncovered another sky beside it, with a cut straight down between the two.
 */
export function createCloudWindow(
  renderer: THREE.WebGLRenderer,
  quad: { render(renderer: THREE.WebGLRenderer): void },
  wind: THREE.Vector2,
) {
  const [before, after, next] = [0, 1, 2].map(() => createPicture(renderer, PICTURE.width, PICTURE.height, false));
  let pictures: Record<'before' | 'after' | 'next', CloudPicture> = { before, after, next };
  const uniforms = {
    closeBefore: { value: before.target.texture },
    closeAfter: { value: after.target.texture },
    closeAreaBefore: { value: before.area },
    closeAreaAfter: { value: after.area },
    closeFade: { value: 1 },
    closeShift: { value: new THREE.Vector4() },
  };
  const ray = new THREE.Vector3(),
    seen = new THREE.Vector4();
  let piece = PIECES,
    fade = PIECES,
    due = 0,
    rush = false,
    last = -1;

  /** The part of the sky in view, or false when there is none, or when it is right overhead. */
  function look(camera: THREE.PerspectiveCamera) {
    camera.getWorldDirection(ray);
    const middle = Math.atan2(ray.z, ray.x);
    let wide = 0,
      low = 90,
      high = -90;
    for (let x = -1; x <= 1; x += 0.5)
      for (const y of [-1, 0, 1]) {
        ray.set(x, y, 0.5).applyMatrix4(camera.projectionMatrixInverse).transformDirection(camera.matrixWorld);
        const aside = Math.atan2(ray.z, ray.x) - middle,
          up = THREE.MathUtils.radToDeg(Math.asin(clamp(ray.y, -1, 1)));
        wide = Math.max(wide, Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))));
        low = Math.min(low, up);
        high = Math.max(high, up);
      }
    if (high <= 0.2 || high > 75 || wide > 1.4) return false;
    const spare = (high - low) * MARGIN;
    low = Math.max(0, low - spare);
    high += spare;
    wide *= 1 + 2 * MARGIN;
    const from = rowOf(low);
    seen.set(0.5 + (middle - wide) / (2 * Math.PI), from, wide / Math.PI, Math.min(1, rowOf(high)) - from);
    return true;
  }
  const holds = ({ area }: CloudPicture) => {
    const aside = (((seen.x - area.x) % 1) + 1) % 1;
    const slack = MARGIN * 0.5 * seen.z;
    return (
      area.z > 0 &&
      (aside < slack || aside > 1 - slack) &&
      Math.abs(seen.z - area.z) < slack &&
      Math.abs(seen.w - area.w) < MARGIN * seen.w
    );
  };

  return {
    uniforms,
    /**
     * `freeze` sets the shape shader to that moment and that part of the sky, and `aim` returns there before a
     * strip is drawn. `changed` asks for a new picture even while
     * time stands still. While the whole sky is `busy` with a sudden change, there is nothing to go by.
     */
    update(
      seconds: number,
      camera: THREE.PerspectiveCamera,
      changed: boolean,
      busy: boolean,
      freeze: (moment: number, area: THREE.Vector4) => void,
      aim: () => void,
    ) {
      const still = seconds === last,
        dt = last < 0 ? 0 : seconds - last;
      last = seconds;
      const inView = look(camera);
      if (changed || busy) {
        // What is shown no longer fits the light. The whole sky takes over until this has caught up.
        for (const picture of Object.values(pictures)) picture.area.z = 0;
        piece = PIECES;
        fade = PIECES;
      }
      if (piece >= PIECES && fade >= PIECES && inView && !busy && !(still && holds(pictures.after))) {
        const { next } = pictures;
        rush = !holds(pictures.after);
        next.moment = seconds + (still ? 0 : (rush ? 1 / RUSH.draw + 1 / RUSH.fade : 2) * SPAN);
        next.area.copy(seen);
        freeze(next.moment, next.area);
        piece = 0;
        due = 0;
      }
      due += (still ? 1 : (dt / SPAN) * PIECES) * (rush ? RUSH.draw : 1);
      const steps = Math.min(MOST, Math.floor(due));
      due = Math.min(due - steps, MOST);
      if (piece < PIECES && steps > 0) {
        aim();
        for (let n = 0; n < steps && piece < PIECES; n++) drawStrip(renderer, quad, pictures.next, piece++, PIECES);
      }
      fade = Math.min(PIECES, fade + steps * (rush ? RUSH.fade / RUSH.draw : 1));
      if (piece === PIECES && fade === PIECES && pictures.next.area.z > 0) {
        const { before: old, after: shown, next: ready } = pictures;
        pictures = { before: shown, after: ready, next: old };
        old.area.z = 0;
        fade = 0;
      }
      const { before: a, after: b } = pictures;
      for (const picture of [a, b]) if (Math.abs(seconds - picture.moment) > STALE) picture.area.z = 0;
      uniforms.closeBefore.value = a.target.texture;
      uniforms.closeAfter.value = b.target.texture;
      uniforms.closeAreaBefore.value = a.area;
      uniforms.closeAreaAfter.value = b.area;
      uniforms.closeFade.value = fade / PIECES;
      const x = seconds - a.moment,
        y = seconds - b.moment;
      uniforms.closeShift.value.set(wind.x * x, wind.y * x, wind.x * y, wind.y * y);
    },
  };
}
