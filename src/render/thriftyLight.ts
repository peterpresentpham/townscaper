import * as THREE from 'three';

const INCLUDE = '#include <lights_fragment_begin>';
const ADD = 'RE_Direct( directLight,';

/**
 * Three.js works out every street lamp for every pixel, even one that is off or out of reach, only to add
 * nothing. This leaves those sums out.
 * Leaving out the shadow of the sun on faces turned away from it gains no time.
 */
export function thriftyLight(fragment: string) {
  const lights = THREE.ShaderChunk.lights_fragment_begin;
  if (!lights.includes(ADD) || !fragment.includes(INCLUDE)) throw new Error('Three.js has changed its lights');
  return fragment.replace(INCLUDE, lights.replaceAll(ADD, `if ( directLight.visible ) ${ADD}`));
}
