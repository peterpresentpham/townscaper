import * as THREE from 'three';
import { screenPass } from '../render/prepare';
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
    return textureLod(clouds,vec2(atan(d.z,d.x)/6.2831853+.5,up/(up+60.)/.6),0.).a;
  }
  void main(){
    lightDir=lightThen[0]; cover=coverThen[0]; presence=presenceThen[0];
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

/** Sunbeams over the finished sky, shared by the sky and the sea that mirrors it. Needs `noise`, `seconds` and the sky. */
export const sunbeamsGLSL = `
  uniform sampler2D raysBefore, raysAfter;
  vec3 raysAt(vec2 spot){
    return mix(textureLod(raysBefore,spot,0.),textureLod(raysAfter,spot,0.),cloudFade).rgb;
  }
  vec3 sunbeams(vec3 col, vec3 d, float h, vec3 warm, float facing, float low){
    float fair=1.-overcast, lit=1.-night;
    // Sunbeams. The first fan out from the sun through the gaps between clouds.
    vec2 spot=cloudSpot(d);
    vec3 rays=raysAt(spot);
    float up=smoothstep(-.12,.03,sunDir.y)*lit*fair*low;
    float fan=smoothstep(.25,1.,rays.r);
    col+=mix(vec3(1.,.88,.66),vec3(1.3,.55,.20),dusk)*up*fan*fan*mix(.20*pow(facing,9.),.25*pow(facing,8.),dusk);
    // Fine streaks round the sun itself, slowly turning into one another.
    vec3 side=normalize(cross(sunDir,vec3(0.,1.,.001))), top=cross(side,sunDir);
    vec2 round_=normalize(vec2(dot(d,side),dot(d,top))+1e-5);
    float streak=.6*texture(noise,vec3(round_*.30+.41,seconds*.004)).g+.4*texture(noise,vec3(round_*.52+.63,.5+seconds*.006)).b;
    streak=smoothstep(.36,.84,streak);
    col+=warm*up*fan*streak*(.30*pow(facing,16.)+.13*pow(facing,5.))*(1.-.5*dusk);
    // The others fall from the clouds to the sea, bright against the shadows between them.
    float steep=up*smoothstep(.10,.34,sunDir.y)*min(1.,rays.b*2.2)*smoothstep(0.,.06,h);
    if(steep>.005){
      float around=0.;
      for(int i=1;i<=3;i++){
        vec2 aside=vec2(.012*float(i*i),0.);
        around+=raysAt(spot+aside).g+raysAt(spot-aside).g;
      }
      // A sky without shadows has no visible beams either.
      float broken=1.-around/6., beam=rays.g*rays.g;
      col*=1.-.58*steep*(1.-beam)*(.45+.55*facing);
      col+=warm*steep*beam*smoothstep(.04,.55,broken)*(.12+.95*pow(facing,3.));
    }
    return col;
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
  const quad = screenPass(
    renderer,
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
    /** The new picture comes after the one that was `later`, or after the earlier one. */
    swap(later = true) {
      const { before: old, after: shown, next: ready } = pictures;
      Object.assign(pictures, { before: later ? shown : old, after: ready, next: later ? old : shown });
      uniforms.raysBefore.value = pictures.before.texture;
      uniforms.raysAfter.value = ready.texture;
    },
  };
}
