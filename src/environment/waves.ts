import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { rng } from '../render/kit';
import { BEARING } from './wind';

const PIXELS = 512,
  COUNT = 56;
/** World units covered by one tile of the picture. */
export const WAVE_TILE = 26;
/** How far single waves stray from the direction of the wind, in radians. */
const SPREAD = 1.7;
/** Waves that a boat rides on have fewer crests than this across the tile. Shorter ones only slap its side. */
const CARRIES = 14;
/** Units per second squared. Long waves run faster than short ones, as on real water. */
const GRAVITY = 5.5;

/**
 * A repeating patch of open water, drawn anew every frame from many small waves.
 * r, g: slope along x and z, b: height. All three vary round 0 by about 1.
 */
export function createWaves(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(PIXELS, PIXELS, {
    depthBuffer: false,
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
  });
  const random = rng(733),
    // x, y: whole waves across the tile, z: speed, w: start. Whole numbers make the tile repeat.
    waves: THREE.Vector4[] = [],
    sizes: number[] = [];
  let slope = 0,
    height = 0;
  for (let n = 0; n < COUNT; n++) {
    const length = 2.2 * Math.pow(17, (n + random()) / COUNT),
      turn = BEARING + (random() + random() - 1) * SPREAD * (0.7 + 0.6 * (n / COUNT));
    const x = Math.round(length * Math.cos(turn)),
      z = Math.round(length * Math.sin(turn)) || 1;
    const k = (2 * Math.PI * Math.hypot(x, z)) / WAVE_TILE,
      size = Math.pow(k, -1.25);
    waves.push(new THREE.Vector4(x, z, Math.sqrt(GRAVITY * k), random() * 2 * Math.PI));
    sizes.push(size);
    slope += (size * k) ** 2 / 4;
    height += size ** 2 / 2;
  }
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      waves: { value: waves },
      sizes: { value: sizes },
      even: { value: new THREE.Vector2(1 / Math.sqrt(slope), 1 / Math.sqrt(height)) },
      seconds: { value: 0 },
    },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 at;
      uniform vec4 waves[${COUNT}];
      uniform float sizes[${COUNT}], seconds;
      uniform vec2 even;
      void main(){
        vec3 sum=vec3(0.);
        for(int i=0;i<${COUNT};i++){
          vec4 w=waves[i];
          float turn=6.2831853*dot(w.xy,at)-w.z*seconds+w.w, s=sin(turn);
          // Crests a little sharper than troughs.
          float bend=cos(turn)*(1.+.45*s);
          sum+=sizes[i]*vec3(w.xy*${((2 * Math.PI) / WAVE_TILE).toFixed(6)}*bend,s);
        }
        gl_FragColor=vec4(sum.xy*even.x,sum.z*even.y,1.);
      }`,
  });
  const quad = new FullScreenQuad(material);
  let drawn = NaN;
  const even = material.uniforms.even.value as THREE.Vector2,
    carrying = waves.flatMap((w, n) => (Math.hypot(w.x, w.y) < CARRIES ? [[w, sizes[n]] as const] : []));
  return {
    texture: target.texture,
    /** The long waves at one place, for what floats there. x, z: slope, y: height, each about -1 to 1. */
    swell(x: number, z: number, seconds: number, out: THREE.Vector3) {
      out.set(0, 0, 0);
      const step = (2 * Math.PI) / WAVE_TILE;
      for (const [w, size] of carrying) {
        const turn = step * (w.x * x + w.y * z) - w.z * seconds + w.w,
          slope = size * step * Math.cos(turn);
        out.x += slope * w.x;
        out.z += slope * w.y;
        out.y += size * Math.sin(turn);
      }
      return out.set(out.x * even.x, out.y * even.y, out.z * even.x);
    },
    update(seconds: number) {
      if (drawn === seconds) return;
      drawn = material.uniforms.seconds.value = seconds;
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(null);
    },
  };
}
