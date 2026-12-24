import * as THREE from 'three';
import { breathe, screenPass, whenReady } from '../render/prepare';

const SIZE = 128;

/**
 * Two repeating blocks of noise, drawn once by the graphics card.
 * `noise` serves the whole sky. r: soft billows, g: medium lumps, b: fine lumps, a: smooth drift.
 * `domes` is what clouds are built from: round heads with sharp creases between them. r: 4 across, g: 8, b: 16.
 * a: curled wisps, for the soft edges.
 */
export function createCloudNoise(renderer: THREE.WebGLRenderer) {
  return { noise: block(renderer, noiseGLSL), domes: block(renderer, domesGLSL) };
}

const noiseGLSL = `
        float smooth_=.5+.62*(drift(p,4.)+.5*drift(p,8.)+.25*drift(p,16.));
        float l4=lumps(p,4.), l8=lumps(p,8.), l16=lumps(p,16.), l32=lumps(p,32.);
        float round_=.6*l4+.28*l8+.12*l16;
        gl_FragColor=clamp(vec4(mix(round_,smooth_,.35), .62*l8+.27*l16+.11*l32, .7*l16+.3*l32, smooth_),0.,1.);`;
const domesGLSL = `
        float d4=domes(p,4.), d8=domes(p,8.), d16=domes(p,16.), d32=domes(p,32.);
        gl_FragColor=vec4(.72*d4+.28*d8, .66*d8+.34*d16, .62*d16+.38*d32, wisps(p));`;

function block(renderer: THREE.WebGLRenderer, drawing: string) {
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
      // Round heads of different sizes. Each ends where it meets the next, in a sharp crease.
      float domes(vec3 p, float period){
        p*=period;
        vec3 cell=floor(p), f=p-cell;
        float highest=0.;
        for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){
          vec3 o=vec3(x,y,z), at_=roll(cell+o,period), d=o+at_-f;
          highest=max(highest,1.-dot(d,d)*(.85+.5*fract(at_.x*7.+at_.z*3.)));
        }
        return highest;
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
      vec3 swirl(vec3 p, float period){ return vec3(drift(p,period),drift(p+.37,period),drift(p+.71,period)); }
      // Threads that curl round each other, as steam does.
      float wisps(vec3 p){
        p+=.085*swirl(p,4.);
        p+=.030*swirl(p+.2,9.);
        float sum=0., w=.5, period=6.;
        for(int i=0;i<4;i++){ sum+=w*(1.-min(1.,abs(drift(p,period))*2.6)); period*=2.; w*=.6; }
        return clamp(sum/1.05,0.,1.);
      }
      void main(){
        vec3 p=vec3(at,slice);
        ${drawing}
      }`,
  });
  const quad = screenPass(renderer, material);
  whenReady(() => {
    for (let z = 0; z < SIZE; z++) {
      material.uniforms.slice.value = (z + 0.5) / SIZE;
      renderer.setRenderTarget(target, z);
      quad.render(renderer);
      breathe(renderer);
    }
    renderer.setRenderTarget(null);
    quad.dispose();
    material.dispose();
  });
  return texture;
}
