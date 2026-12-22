import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { cloudShapeGLSL, pictureGLSL } from './cloudShape';

/** Rays are soft, so a small picture of the whole sky is enough. */
const PICTURE = { width: 1536, height: 256 };
export const RAY_PIECES = 8;

const drawing = `
  ${pictureGLSL}
  ${cloudShapeGLSL}
  uniform sampler2D clouds;
  uniform vec3 sunDir, slant;
  float cloudAt(vec3 d){
    float up=degrees(asin(clamp(d.y,0.,1.)));
    return textureLod(clouds,vec2(atan(d.z,d.x)/6.2831853+.5,up/(up+45.)*1.5),0.).a;
  }
  void main(){
    vec3 d=wayOf(at);
    // r: how open the way is from here towards the sun. Gaps between clouds send out a fan.
    float open=0., all=0.;
    for(int i=0;i<56;i++){
      float k=(float(i)+.5)/56., w=1.-.55*k;
      open+=w*(1.-cloudAt(normalize(mix(d,sunDir,k*.96))));
      all+=w;
    }
    open/=all;
    // g: how much of the misty air below the clouds is in the sun. b: how much of that air there is.
    float sunny=0., air=0., far=min(distanceTo(1.5,max(0.,d.y)),44.), last=0.;
    float shake=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    for(int i=1;i<=40;i++){
      float t=far*pow(float(i)/40.,1.5), size=t-last;
      vec3 p=along(d,mix(last,t,shake));
      last=t;
      // Follow the sunbeam up to where it came through the clouds.
      vec3 q=p+slant*max(0.,1.55-p.y)/slant.y;
      float cloud=max(shapeAt(q,false),shapeAt(q+slant*.55,false))-.15;
      float mist=exp(-p.y/.9-t/26.)*size;
      sunny+=mist*exp(-max(0.,cloud)*13.);
      air+=mist;
    }
    gl_FragColor=vec4(open,sunny/max(air,1e-4),1.-exp(-air*.16),1.);
  }
`;

/** Sunbeams between the clouds, worked out from the clouds themselves whenever these are redrawn. */
export function createSkyRays(renderer: THREE.WebGLRenderer, shape: Record<string, THREE.IUniform>) {
  const [before, after, next] = [0, 1, 2].map(() => {
    const t = new THREE.WebGLRenderTarget(PICTURE.width, PICTURE.height, {
      depthBuffer: false,
      type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    });
    t.texture.wrapS = THREE.RepeatWrapping;
    t.scissorTest = true;
    return t;
  });
  const pictures = { before, after, next };
  const uniforms = { raysBefore: { value: before.texture }, raysAfter: { value: after.texture } };
  const own = {
    clouds: { value: null as THREE.Texture | null },
    sunDir: { value: new THREE.Vector3(0, 1, 0) },
    slant: { value: new THREE.Vector3(0, 1, 0) },
  };
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { ...shape, ...own },
      vertexShader: `
        varying vec2 at;
        void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: drawing,
    }),
  );
  return {
    uniforms,
    aim(sun: THREE.Vector3) {
      own.sunDir.value.copy(sun);
      own.sunDir.value.y = Math.max(0.01, sun.y);
      own.sunDir.value.normalize();
      // Beams of a very low sun would run level and never reach the sea.
      own.slant.value.copy(sun);
      own.slant.value.y = Math.max(0.3, sun.y);
      own.slant.value.normalize();
    },
    draw(n: number, clouds: THREE.Texture) {
      own.clouds.value = clouds;
      const from = (n * PICTURE.width) / RAY_PIECES;
      pictures.next.scissor.set(from, 0, PICTURE.width / RAY_PIECES, PICTURE.height);
      renderer.setRenderTarget(pictures.next);
      quad.render(renderer);
      renderer.setRenderTarget(null);
    },
    swap() {
      const { before: old, after: shown, next: ready } = pictures;
      Object.assign(pictures, { before: shown, after: ready, next: old });
      uniforms.raysBefore.value = shown.texture;
      uniforms.raysAfter.value = ready.texture;
    },
  };
}
