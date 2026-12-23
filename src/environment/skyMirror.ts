import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { skyInGLSL } from './skyColour';

const SIZE = { width: 2048, height: 512 };
/** One strip is drawn anew with every picture. The sky changes far too slowly to tell. */
const STRIPS = 8;
/** A change larger than this was made by hand, and has to show at once. */
const JUMP = { sun: 0.02, grey: 0.05 };

/**
 * The sky as the sea reflects it, in one small picture. Waves send neighbouring pixels to places far apart in
 * the sky. In the big pictures of the clouds, the card would spend its time waiting for memory.
 */
export function createSkyMirror(renderer: THREE.WebGLRenderer, uniforms: Record<string, THREE.IUniform>) {
  const target = new THREE.WebGLRenderTarget(SIZE.width, SIZE.height, {
    depthBuffer: false,
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
  });
  target.texture.wrapS = THREE.RepeatWrapping;
  target.scissorTest = true;
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `
        varying vec2 at;
        ${skyInGLSL}
        void main(){
          // The way back from \`cloudSpot\`.
          float part=.6*at.y, up=radians(min(90.,60.*part/(1.-part))), turn=6.2831853*(at.x-.5);
          vec3 d=vec3(cos(up)*cos(turn),max(.006,sin(up)),cos(up)*sin(turn));
          gl_FragColor=vec4(skyIn(d,seaMist(d,dusk,night)),1.);
        }`,
    }),
  );
  /** Where the sun stood and how grey it was when the first strip was drawn. */
  const sunThen = new THREE.Vector3();
  let strip = 0,
    greyThen = -1,
    last = -1;
  return {
    texture: target.texture,
    update(now: number) {
      const sun = uniforms.sunDir.value as THREE.Vector3,
        overcast = uniforms.overcast.value as number;
      // While the time stands still, a new choice would otherwise stay half done.
      const all =
        now === last || last < 0 || sunThen.distanceTo(sun) > JUMP.sun || Math.abs(greyThen - overcast) > JUMP.grey;
      last = now;
      const wide = SIZE.width / STRIPS;
      target.scissor.set(all ? 0 : strip * wide, 0, all ? SIZE.width : wide, SIZE.height);
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(null);
      strip = (strip + 1) % STRIPS;
      if (all || !strip) {
        sunThen.copy(sun);
        greyThen = overcast;
      }
    },
  };
}
