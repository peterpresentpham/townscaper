import * as THREE from 'three';
import { DAY_MINUTES } from '../core/config.ts';

/** Real seconds in one full day. */
export const DAY_LENGTH = DAY_MINUTES * 60;
export type Mode = 'auto' | 'day' | 'dusk' | 'night';

/** Everything the scene needs to know about the time of day. */
export interface Daylight {
  /** 0 by day, 1 at night. */
  night: number;
  /** 1 while the sun is low, at dawn as well as at sunset. */
  dusk: number;
  /** Where the sun and the moon are drawn in the sky. */
  sun: THREE.Vector3;
  moon: THREE.Vector3;
  /** Direction the scene is lit from. Higher than the drawn sun, so shadows never grow endless. */
  light: THREE.Vector3;
  /** 0 in deep twilight, while the light hands over from the sun to the moon. */
  strength: number;
}

const HIGH_SUN = new THREE.Vector3(-34, 38, 13).normalize();
const LOW_SUN = new THREE.Vector3(8, 3, -38).normalize();
const LOW_LIGHT = new THREE.Vector3(8, 19, -38).normalize();
/** Compass bearings in degrees at sunrise, mid-morning and sunset, matching the fixed views above. */
const BEARINGS = [
  [6, 102],
  [10, 159],
  [18, 282],
];
const NOON_HEIGHT = 55;
/** Height in degrees at which the sun stops and the moon starts lighting the town. */
const HANDOVER = -7;
/** How fast a chosen time of day fades in, per second. */
const FADE = 1.2;
const LIGHT_FADE = 3;
/** Turns wider than this fade out and in again instead of sweeping the shadows round. */
const SMALL_TURN = THREE.MathUtils.degToRad(2.5);
/** Clock time that matches each fixed view, so the day carries on from there. */
const HOURS = { day: 10, dusk: 17.7, night: 22 };

const { smoothstep, degToRad } = THREE.MathUtils;
/** Height of the sun in degrees. */
export const height = (hour: number) => NOON_HEIGHT * Math.sin((Math.PI * (hour - 6)) / 12);

function bearing(hour: number) {
  const [rise, morning, set] = BEARINGS;
  const [a, b] = hour < morning[0] ? [rise, morning] : [morning, set];
  return a[1] + ((hour - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
}
function direction(degrees: number, up: number) {
  const flat = Math.cos(degToRad(up));
  return new THREE.Vector3(
    flat * Math.cos(degToRad(degrees)),
    Math.sin(degToRad(up)),
    flat * Math.sin(degToRad(degrees)),
  );
}

export function daylightAt(hour: number): Daylight {
  const up = height(hour);
  const sunBearing = bearing(hour),
    // The moon follows the path of the sun, half a day later.
    moonBearing = bearing((hour + 12) % 24);
  const bySun = up > HANDOVER;
  const lift = (angle: number) => Math.max(22, 24 + angle * 0.48);
  return {
    night: 1 - smoothstep(up, -20, 1),
    dusk: 1 - smoothstep(up, 6, 24),
    sun: direction(sunBearing, up),
    moon: direction(moonBearing, -up),
    light: bySun ? direction(sunBearing, lift(up)) : direction(moonBearing, lift(-up)),
    strength: bySun ? smoothstep(up, HANDOVER, 1) : smoothstep(-up, -HANDOVER, 16),
  };
}

function fixed(mode: Exclude<Mode, 'auto'>): Daylight {
  const low = mode === 'dusk';
  return {
    night: Number(mode === 'night'),
    dusk: Number(low),
    sun: (low ? LOW_SUN : HIGH_SUN).clone(),
    moon: HIGH_SUN.clone(),
    light: (low ? LOW_LIGHT : HIGH_SUN).clone(),
    strength: 1,
  };
}

export function createDaylight(mode: Mode, hour = 8) {
  const wanted = () => (mode === 'auto' ? daylightAt(hour) : fixed(mode));
  const now = wanted();
  let gate = 1;
  const step = (from: number, to: number, by: number) =>
    from < to ? Math.min(to, from + by) : Math.max(to, from - by);

  return {
    now,
    get mode() {
      return mode;
    },
    get hour() {
      return hour;
    },
    /** What a clock in the town shows. */
    get clock() {
      return mode === 'auto' ? hour : HOURS[mode];
    },
    choose(next: Mode) {
      if (mode !== 'auto' && next === 'auto') hour = HOURS[mode];
      mode = next;
    },
    /**
     * Fade towards the wanted light over `dt` and move the clock on by `passed`, which also counts
     * the time the page was hidden. With `instant`, a chosen time of day appears without a fade.
     */
    update(dt: number, passed: number, instant = false) {
      if (mode === 'auto') hour = (hour + (passed * 24) / DAY_LENGTH) % 24;
      const next = wanted();
      if (instant) {
        gate = 1;
        now.light.copy(next.light);
        now.sun.copy(next.sun);
        now.moon.copy(next.moon);
        now.night = next.night;
        now.dusk = next.dusk;
      } else {
        now.night = step(now.night, next.night, dt * FADE);
        now.dusk = step(now.dusk, next.dusk, dt * FADE);
        const follow = 1 - Math.exp(-dt * 4);
        now.sun.lerp(next.sun, follow).normalize();
        now.moon.lerp(next.moon, follow).normalize();
        if (now.light.angleTo(next.light) > SMALL_TURN) {
          gate = Math.max(0, gate - dt * LIGHT_FADE);
          if (!gate) now.light.copy(next.light);
        } else {
          gate = Math.min(1, gate + dt * LIGHT_FADE);
          now.light.copy(next.light);
        }
      }
      now.strength = next.strength * gate;
    },
  };
}
