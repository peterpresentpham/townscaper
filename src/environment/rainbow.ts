import * as THREE from 'three';

const { smoothstep } = THREE.MathUtils;
/** Rain from which its drops are thick enough for a full bow. */
const DROPS = 0.35;
/** Overcast at which the first sun reaches the drops, and at which all of it does, as in a shower in sunshine. */
const SUN_OUT = [0.4, 0.2];
/** Seconds that the shower can still be seen out over the sea once it has left the town, and the last of them, in which it thins out. */
const LEAVES = 56,
  THINS = 22;
/** Seconds that a bow stays at most, and until the next one when it goes on raining in sunshine. */
const STAYS = 45,
  PAUSE = 25;
/** Seconds in which a bow comes out, and in which it fades. */
const RISE = 9,
  FADE = 14;
/** Height of the sun, as the y of its direction, between which its rainbow stands clear of the sea. */
export const LOW_SUN: [number, number] = [0.03, 0.5];

const near = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by));

/**
 * How strong a rainbow is, from 0 to 1. It takes drops and sunshine at the same time: under heavy cloud there is
 * none. It comes out as the clouds part, and fades as the shower draws away. `hurry` shortens it on short days.
 */
export function createRainbow(hurry: number) {
  let left = 0,
    shown = 0,
    pause = 0,
    level = 0;
  return (dt: number, { rain, overcast }: { rain: number; overcast: number }) => {
    const passed = dt * hurry;
    left = rain > 0.05 ? LEAVES * Math.min(1, Math.max(left / LEAVES, rain / DROPS)) : Math.max(0, left - passed);
    pause = Math.max(0, pause - passed);
    const sun = 1 - smoothstep(overcast, SUN_OUT[1], SUN_OUT[0]);
    let wanted = pause ? 0 : sun * smoothstep(left, 0, THINS);
    if (wanted > 0.05) shown += passed;
    if (shown > STAYS) {
      shown = wanted = 0;
      pause = PAUSE;
    } else if (!level && !wanted) shown = 0;
    level = near(level, wanted, passed / (wanted > level ? RISE : FADE));
    return level;
  };
}

/**
 * Where the bow stands: opposite the sun. A day of the game lasts minutes, so that a bow bound to the sun would
 * sink into the sea before one's eyes. A real one is gone long before that can be seen. So it keeps the place at
 * which it came out, and only fades.
 */
export function createBowPlace() {
  /** The way to the sun that makes this bow. */
  const sun = new THREE.Vector3(0, 1, 0);
  let clear = 0;
  return {
    sun,
    /** `strength` comes from the weather. Returns how much of it can be seen. */
    update(dt: number, strength: number, now: THREE.Vector3) {
      const low = ({ y }: THREE.Vector3) => y > LOW_SUN[0] && y < LOW_SUN[1];
      if (strength * clear < 0.004) sun.copy(now);
      clear = near(clear, low(sun) && now.y > 0 ? 1 : 0, dt / RISE);
      return strength * clear;
    },
  };
}
