import * as THREE from 'three';
import type { Weather } from './weather';

/** The wind has one direction for clouds, waves, smoke, leaves, sails and birds. This is where it blows to: x, z. */
export const DOWNWIND = new THREE.Vector2(-0.952, -0.305).normalize();
/** Its bearing, as an angle from +x towards +z. */
export const BEARING = Math.atan2(DOWNWIND.y, DOWNWIND.x);

/** How hard it blows, from 0 to 1. */
const FORCE = { calm: 0.1, breezy: 0.38, rain: 0.16, snow: 0.08, storm: 0.55 };
/** How fast leaves and washing sway, in a calm and in a storm. */
const PACE = { calm: 0.85, storm: 1.9 };
/** Share of the way to a new force covered in a second. */
const EASE = 0.5;

/** x, y: where it blows to, z: force, w: a clock that runs faster the harder it blows. */
export const wind = { value: new THREE.Vector4(DOWNWIND.x, DOWNWIND.y, FORCE.calm, 0) };

/** Gusts that roll over the bay with the wind. Needs `uniform vec4 wind`. About 0 to 1. */
export const gustGLSL = `
  float gustAt(vec2 p){
    float along=dot(p,wind.xy), beside=dot(p,vec2(-wind.y,wind.x));
    return .5+.3*sin(.21*along-.62*wind.w+.6*sin(.13*beside))+.2*sin(.47*along-1.07*wind.w+.31*beside+1.7);
  }
`;
/** The same for things that are moved from outside the shaders. */
export function gustAt(x: number, z: number) {
  const { x: a, y: b, w } = wind.value,
    along = x * a + z * b,
    beside = z * a - x * b;
  return (
    0.5 +
    0.3 * Math.sin(0.21 * along - 0.62 * w + 0.6 * Math.sin(0.13 * beside)) +
    0.2 * Math.sin(0.47 * along - 1.07 * w + 0.31 * beside + 1.7)
  );
}

let last = 0;
/** Call once a frame. `seconds` stands still while motion is off, and then so does everything in the wind. */
export function blow(seconds: number, breeze: number, { rain, snow, storm, mist }: Weather) {
  const dt = Math.max(0, seconds - last);
  last = seconds;
  const wanted =
    (FORCE.calm + (FORCE.breezy - FORCE.calm) * breeze + FORCE.rain * rain + FORCE.snow * snow + FORCE.storm * storm) *
    (1 - 0.7 * mist);
  const w = wind.value;
  w.z += (Math.min(1, wanted) - w.z) * (1 - Math.exp(-EASE * dt));
  w.w += dt * (PACE.calm + (PACE.storm - PACE.calm) * w.z);
}
