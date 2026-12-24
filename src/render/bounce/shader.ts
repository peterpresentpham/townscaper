import * as THREE from 'three';
import { BLOCK } from './voxels.ts';

/** One result of the worker on the graphics card. `gain` follows the sky until the next result is there. */
export interface Volume {
  map: THREE.Data3DTexture;
  min: THREE.Vector3;
  size: THREE.Vector3;
  gain: number;
}
const volume = (): Volume => ({
  map: new THREE.Data3DTexture(),
  min: new THREE.Vector3(),
  size: new THREE.Vector3(1, 1, 1),
  gain: 1,
});
/** Shared by everything in the open. `bounceOn` goes from 0, the plain light of the sky, to 1. */
export const bounceUniforms = {
  bounceOn: { value: 0 },
  /** From `bounceOld` at 0 to `bounceNew` at 1. */
  bounceFade: { value: 1 },
  /** How much of the shade is given back, so that a town without sun does not turn dull. */
  bounceLift: { value: 0 },
  bounceOldMap: { value: volume().map as THREE.Data3DTexture },
  bounceNewMap: { value: volume().map as THREE.Data3DTexture },
  bounceOld: { value: volume() },
  bounceNew: { value: volume() },
};
/** The coarse town itself: paint, and in alpha how solid a block is. For what is seen in puddles. */
export const townUniforms = {
  townMap: { value: new THREE.Data3DTexture() },
  townMin: { value: new THREE.Vector3() },
  townSize: { value: new THREE.Vector3(1, 1, 1) },
};

const HEMISPHERE = 'irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );';
/** Light is read this far in front of a wall, clear of the wall itself. */
const STAND_OFF = 0.8 * BLOCK;

/** `bounceFrom` tells the light that falls on a face at a place, `bounceAt` with everything faded in. */
export const bounceGLSL = `
  precision highp sampler3D;
  struct Bounce { vec3 min; vec3 size; float gain; };
  uniform float bounceOn, bounceFade, bounceLift;
  uniform sampler3D bounceOldMap, bounceNewMap;
  uniform Bounce bounceOld, bounceNew;
  vec3 bounceFrom(sampler3D map, Bounce b, vec3 at, vec3 n){
    vec3 p=(at-b.min)/b.size;
    // Three pictures lie on top of each other. Half a block keeps them from running into one another.
    float half_=.5*${BLOCK.toFixed(2)}/b.size.y;
    p.y=clamp(p.y,half_,1.-half_)/3.;
    vec4 x=texture(map,p), y=texture(map,p+vec3(0.,1./3.,0.)), z=texture(map,p+vec3(0.,2./3.,0.));
    return b.gain*max(vec3(0.),x.rgb+2.*(vec3(x.a,y.rg)*n.x+vec3(y.ba,z.r)*n.y+z.gba*n.z));
  }
  vec3 bounceAt(vec3 place, vec3 n, vec3 plain){
    vec3 at=place+${STAND_OFF.toFixed(2)}*n;
    vec3 now=bounceFrom(bounceNewMap,bounceNew,at,n);
    if(bounceFade<1.) now=mix(bounceFrom(bounceOldMap,bounceOld,at,n),now,bounceFade);
    return mix(plain,mix(now,max(now,plain),bounceLift),bounceOn);
  }
`;

/**
 * Puts the light of the sky, and what walls and streets send on, in place of the hemisphere light.
 * `place` is the name of a varying with the place in the world.
 */
export function bounced(shader: THREE.WebGLProgramParametersWithUniforms, place: string) {
  if (!shader.fragmentShader.includes(HEMISPHERE)) throw new Error('Three.js has changed its lights');
  Object.assign(shader.uniforms, bounceUniforms);
  shader.fragmentShader =
    bounceGLSL +
    shader.fragmentShader.replace(
      HEMISPHERE,
      `{
        vec3 plain = getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
        irradiance += bounceOn > 0. ? bounceAt( ${place}, inverseTransformDirection( geometryNormal, viewMatrix ), plain ) : plain;
      }`,
    );
}
