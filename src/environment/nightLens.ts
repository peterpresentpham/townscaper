import * as THREE from 'three';

/**
 * The game looks at the town through a long lens that shows a small piece of sky. So the stars get a
 * wider lens of their own, as in a stitched panorama: the horizon stays where it is, and everything
 * above it is drawn closer together. Without this only a scrap of the Milky Way would ever fit in.
 * The lens itself stands still: it is aimed once at nightfall, so the sky turns past like the clouds do.
 */

/** Degrees of night sky that fit across the picture. */
const ACROSS = 158;
/** The most the sky is squeezed, sideways (a phone held upright needs that much) and upwards. */
const MOST = { across: 5.5, up: 4.4 };
/** Height of view in degrees from which the lens starts to help, and where it helps fully. */
const WIDE = 60,
  LONG = 27;

export const nightLensGLSL = `
  // x: the bearing the lens was aimed at, y and z: how much the sky is squeezed sideways (a whole number) and upwards.
  uniform vec3 nightLens;
  // Where the camera faces.
  uniform float nightView;
  // Overhead the squeeze fades out, or the sky would tear there.
  float squeezeAt(float up){ return mix(nightLens.y,1.,smoothstep(.22,.62,up)); }
  float turnFrom(float a, float middle){ return mod(a-middle+3.14159265,6.2831853)-3.14159265; }
  vec3 wayTo(float round_, float up){ return vec3(cos(up)*cos(round_),sin(up),cos(up)*sin(round_)); }
  // From a direction in the picture to the place in the sky that is shown there. The squeezed sky goes round
  // several times. \`here\` is 1 on the first round and 0 on the others, for what may only be seen once.
  vec3 throughLens(vec3 d, out float here){
    float up=asin(clamp(d.y,0.,1.))/1.5707963;
    float round_=turnFrom(atan(d.z,d.x),nightLens.x)*squeezeAt(up);
    here=1.-smoothstep(2.2,3.,abs(round_));
    return wayTo(nightLens.x+round_,(1.-pow(1.-up,nightLens.z))*1.5707963);
  }
  // And back again. What belongs to the Milky Way (\`once\`) stays beside it. Any other star is shown on every
  // round, and this is the one nearest to where the camera faces.
  vec3 intoPicture(vec3 s, float once){
    float up=1.-pow(1.-asin(clamp(s.y,0.,1.))/1.5707963,1./nightLens.z);
    float round_=turnFrom(atan(s.z,s.x),nightLens.x), whole=6.2831853/nightLens.y;
    float first=nightLens.x+round_/squeezeAt(up), any=nightLens.x+round_/nightLens.y;
    any+=whole*floor((nightView-any)/whole+.5);
    return wayTo(mix(any,first,once),up*1.5707963);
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

export function aimLens(lens: THREE.Vector3, camera: THREE.PerspectiveCamera) {
  camera.updateMatrixWorld();
  const { radToDeg, degToRad, clamp, smoothstep } = THREE.MathUtils;
  const across = 2 * radToDeg(Math.atan(Math.tan(degToRad(camera.fov / 2)) * camera.aspect));
  const help = 1 - smoothstep(camera.fov, LONG, WIDE);
  // A whole number, or the rounds would not meet behind the camera.
  lens.y = Math.round(1 + (clamp(ACROSS / across, 1, MOST.across) - 1) * help);
  lens.z = 1 + (MOST.up - 1) * help;
}
