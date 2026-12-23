import * as THREE from 'three';

/**
 * The game looks at the town through a long lens that shows a small piece of sky. So the stars get a
 * wider lens of their own, as in a stitched panorama: the horizon stays where it is, and everything
 * above it is drawn closer together. Without this only a scrap of the Milky Way would ever fit in.
 */

/** Degrees of night sky that fit across the picture. */
const ACROSS = 158;
/** The most the sky is squeezed, sideways (a phone held upright needs that much) and upwards. */
const MOST = { across: 5.5, up: 4.4 };
/** Height of view in degrees from which the lens starts to help, and where it helps fully. */
const WIDE = 60,
  LONG = 27;

export const nightLensGLSL = `
  // x: where the camera faces, y and z: how much the sky is squeezed sideways and upwards.
  uniform vec3 nightLens;
  // Overhead the squeeze fades out, or the sky would tear there.
  float squeezeAt(float up){ return mix(nightLens.y,1.,smoothstep(.22,.62,up)); }
  float turnFrom(float a){ return mod(a-nightLens.x+3.14159265,6.2831853)-3.14159265; }
  vec3 wayTo(float round_, float up){ return vec3(cos(up)*cos(round_),sin(up),cos(up)*sin(round_)); }
  // From a direction in the picture to the place in the sky that is shown there.
  vec3 throughLens(vec3 d){
    float up=asin(clamp(d.y,0.,1.))/1.5707963;
    return wayTo(nightLens.x+turnFrom(atan(d.z,d.x))*squeezeAt(up),(1.-pow(1.-up,nightLens.z))*1.5707963);
  }
  // And back again.
  vec3 intoPicture(vec3 s){
    float up=1.-pow(1.-asin(clamp(s.y,0.,1.))/1.5707963,1./nightLens.z);
    return wayTo(nightLens.x+turnFrom(atan(s.z,s.x))/squeezeAt(up),up*1.5707963);
  }
`;

/** Compass bearing of the camera. Its right side is always level, so this works at any tilt. */
export function facing(camera: THREE.PerspectiveCamera) {
  const e = camera.matrixWorld.elements;
  return Math.atan2(-e[0], e[2]);
}

/** Half the width of the night sky in the picture, in radians. */
export function halfAcross(lens: THREE.Vector3, camera: THREE.PerspectiveCamera) {
  return Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect) * lens.y;
}

/** Returns how much the lens helps, from 0 to 1. */
export function aimLens(lens: THREE.Vector3, camera: THREE.PerspectiveCamera) {
  camera.updateMatrixWorld();
  const { radToDeg, degToRad, clamp, smoothstep } = THREE.MathUtils;
  const across = 2 * radToDeg(Math.atan(Math.tan(degToRad(camera.fov / 2)) * camera.aspect));
  const help = 1 - smoothstep(camera.fov, LONG, WIDE);
  lens.set(facing(camera), 1 + (clamp(ACROSS / across, 1, MOST.across) - 1) * help, 1 + (MOST.up - 1) * help);
  return help;
}
