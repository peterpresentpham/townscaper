import * as THREE from 'three';
import { same, SIGNS } from './rest.ts';

/** Milliseconds from one picture to the next: while someone plays, once they only look on, and once they are gone. */
const PLAYED = 1000 / 60,
  WATCHED = 1000 / 30,
  LEFT = 1000 / 15;
/** Seconds without a touch after which someone only looks on, and after which they are taken to be gone. */
const LOOKS_ON = 20,
  GONE = 180;
/** Seconds after the last touch from which another window in front counts. */
const ELSEWHERE = 2;
/** Seconds for which the view counts as moving after its last move. */
const SETTLES = 0.4;

export interface Attention {
  /** Seconds since the last touch, and since the view last moved. */
  untouched: number;
  still: number;
  /** Whether the page is the one that gets the keys. */
  focused: boolean;
  /** Something is on that should be seen or filmed as smoothly as ever. */
  special: boolean;
}

/** The least time between two pictures. 0 while the view moves: then every tick of the screen shows. */
export function leastGap({ untouched, still, focused, special }: Attention) {
  if (still < SETTLES) return 0;
  if (special) return PLAYED;
  if (untouched > GONE) return LEFT;
  return untouched > LOOKS_ON || (!focused && untouched > ELSEWHERE) ? WATCHED : PLAYED;
}

/**
 * Lets the graphics card rest when nobody would notice. The town never stands still, so without this it would work
 * as hard for an empty room as for a player, and heat up the computer. Pictures look the same, there are only fewer.
 */
export function createEase(camera: THREE.PerspectiveCamera) {
  const view = new THREE.Matrix4();
  let touched = performance.now(),
    moved = touched;
  const touch = () => {
    touched = performance.now();
  };
  for (const sign of SIGNS) addEventListener(sign, touch, { capture: true, passive: true });
  document.addEventListener('visibilitychange', touch);
  /** Call on every tick of the screen. */
  return (special: boolean) => {
    const now = performance.now();
    if (!same(view, camera.matrixWorld)) {
      view.copy(camera.matrixWorld);
      moved = now;
    }
    return leastGap({
      untouched: (now - touched) / 1000,
      still: (now - moved) / 1000,
      focused: document.hasFocus(),
      special,
    });
  };
}
