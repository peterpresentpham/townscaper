import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const SIZE = 128;

/**
 * A repeating block of noise that the clouds are carved from, drawn once by the graphics card.
 * r: soft billows, g: medium lumps, b: fine lumps, a: smooth drift.
 */
export function createCloudNoise(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGL3DRenderTarget(SIZE, SIZE, SIZE, { depthBuffer: false });
  const { texture } = target;
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { slice: { value: 0 } },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      varying vec2 at;
      uniform float slice;
      vec3 roll(vec3 cell, float period){
        uvec3 v=uvec3(mod(cell,period)+vec3(period,2.*period,3.*period))*1664525u+1013904223u;
        v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
        v^=v>>16u;
        v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y;
        return vec3(v)/4294967295.;
      }
      // Bright in the middle of round cells: the shape of a cauliflower.
      float lumps(vec3 p, float period){
        p*=period;
        vec3 cell=floor(p), f=p-cell;
        float nearest=1.;
        for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){
          vec3 o=vec3(x,y,z), d=o+roll(cell+o,period)-f;
          nearest=min(nearest,dot(d,d));
        }
        return 1.-sqrt(nearest);
      }
      float slope(vec3 cell, vec3 corner, vec3 f, float period){
        return dot(roll(cell+corner,period)*2.-1.,f-corner);
      }
      float drift(vec3 p, float period){
        p*=period;
        vec3 c=floor(p), f=p-c, u=f*f*f*(f*(f*6.-15.)+10.);
        vec2 o=vec2(0.,1.);
        return mix(
          mix(mix(slope(c,o.xxx,f,period),slope(c,o.yxx,f,period),u.x),mix(slope(c,o.xyx,f,period),slope(c,o.yyx,f,period),u.x),u.y),
          mix(mix(slope(c,o.xxy,f,period),slope(c,o.yxy,f,period),u.x),mix(slope(c,o.xyy,f,period),slope(c,o.yyy,f,period),u.x),u.y),u.z);
      }
      void main(){
        vec3 p=vec3(at,slice);
        float smooth_=.5+.62*(drift(p,4.)+.5*drift(p,8.)+.25*drift(p,16.));
        float l4=lumps(p,4.), l8=lumps(p,8.), l16=lumps(p,16.), l32=lumps(p,32.);
        float round_=.6*l4+.28*l8+.12*l16;
        gl_FragColor=clamp(vec4(mix(round_,smooth_,.35), .62*l8+.27*l16+.11*l32, .7*l16+.3*l32, smooth_),0.,1.);
      }`,
  });
  const quad = new FullScreenQuad(material);
  for (let z = 0; z < SIZE; z++) {
    material.uniforms.slice.value = (z + 0.5) / SIZE;
    renderer.setRenderTarget(target, z);
    quad.render(renderer);
  }
  renderer.setRenderTarget(null);
  quad.dispose();
  material.dispose();
  return texture;
}
