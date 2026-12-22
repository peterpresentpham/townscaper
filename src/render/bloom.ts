import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Filter only highlights, keeping the main colour and depth buffers intact.
export function createBloom(renderer: THREE.WebGLRenderer, type: THREE.TextureDataType) {
  const levels = [2, 4, 8, 16, 32].map(() => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false }));
  const uniforms = {
    inputMap: { value: null as THREE.Texture | null },
    stepUV: { value: new THREE.Vector2() },
    threshold: { value: 0 },
  };
  const pass = new FullScreenQuad(
    new THREE.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `varying vec2 coord;
    void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 coord;
    uniform sampler2D inputMap;
    uniform vec2 stepUV;
    uniform float threshold;
    vec3 tap(vec2 offset){
      vec3 c=texture2D(inputMap,coord+offset*stepUV).rgb;
      float light=max(c.r,max(c.g,c.b));
      // One broken pixel would otherwise spread into a black square.
      if(isnan(light) || isinf(light)) return vec3(0.);
      return c*smoothstep(threshold-.18,threshold+.4,light);
    }
    void main(){
      vec3 c=tap(vec2(0.))*4.;
      c+=tap(vec2(-1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,-1.))+tap(vec2(1.,1.));
      gl_FragColor=vec4(c*.125,1.);
    }`,
    }),
  );
  function render(input: THREE.WebGLRenderTarget, night: number) {
    for (const [i, out] of levels.entries()) {
      out.setSize(Math.max(1, input.width >> 1), Math.max(1, input.height >> 1));
      uniforms.inputMap.value = input.texture;
      uniforms.stepUV.value.set(0.96 / input.width, 0.96 / input.height);
      uniforms.threshold.value = i === 0 ? 1.06 - 0.47 * night : -1;
      renderer.setRenderTarget(out);
      pass.render(renderer);
      input = out;
    }
  }
  return { render, small: levels[1].texture, medium: levels[3].texture, wide: levels[4].texture };
}
