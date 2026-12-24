import * as THREE from 'three';
import { bounceUniforms, bounceGLSL, townUniforms } from '../render/bounce/shader';
import type { Slab } from '../render/kit';
import { puddleGLSL } from '../render/puddles';
import { coating } from '../render/surfaces';
import { skyInGLSL } from './skyColour';
import { wind } from './wind';

/** Share of the sky that shows on top of the houses: the water is never quite flat. */
const SHEEN = 0.3;
/** Clear of the stones below. */
const LIFT = 0.004;

/**
 * What puddles show: the sky, and the houses as the coarse grid of the town knows them. The street is never
 * still in the rain, so soft shapes are all there is to see.
 */
const shineGLSL = `
  uniform sampler3D townMap;
  uniform vec3 townMin, townSize;
  uniform float rain, lamplight;
  uniform vec4 wind;
  float pigment(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  // Slope of the rings that drops make. One lands in each cell, somewhere new every time.
  vec2 ringSlope(vec2 p, float rate){
    vec2 cell=floor(p);
    float first=pigment(cell), clock=wind.w*rate+first*7., turn=floor(clock), life=fract(clock);
    float a=pigment(cell+turn*17.), b=pigment(cell.yx+turn*31.+5.);
    vec2 away=fract(p)-.28-.44*vec2(a,b);
    float far=length(away), wide=.05+1.5*fwidth(p.x);
    float ring=sin(clamp((far-.27*life)/wide,-1.,1.)*3.1416);
    return away/max(far,.01)*ring*(1.-life)*step(fract(a*9.+b),rain)*min(1.,.05/wide);
  }
  // Light of the houses along a ray, and in w the share of it that gets past them.
  vec4 townIn(vec3 from, vec3 ray, float careful){
    vec3 sum=vec3(0.);
    float left=1., far=.35, stride=mix(.75,.42,careful);
    int steps=careful>.5?18:9;
    for(int i=0;i<steps && left>.03;i++){
      vec3 at=from+ray*far;
      // The lowest blocks hold the street itself.
      vec3 p=(vec3(at.x,max(at.y,.42),at.z)-townMin)/townSize;
      if(any(lessThan(p.xz,vec2(0.))) || any(greaterThan(p,vec3(1.)))) break;
      vec4 block=textureLod(townMap,p,0.);
      if(block.a>.02){
        float cover=smoothstep(.12,.6,block.a)*left;
        vec3 face=-normalize(vec3(ray.x,.35*ray.y,ray.z)), front=at+face*.9;
        vec3 lit=bounceFrom(bounceNewMap,bounceNew,front,face)*.62;
        // Lamps by the doors, which the light of the grid knows nothing about.
        lit+=vec3(1.,.52,.22)*.045*lamplight*exp(-.6*max(0.,at.y));
        sum+=cover*block.rgb/block.a*lit;
        left-=cover;
      }
      far+=stride;
      stride*=mix(1.17,1.09,careful);
    }
    return vec4(sum,left);
  }
`;

/**
 * Rain that gathers on the streets, as a sheet of its own over the stones, in one draw call. As a part of the
 * material of the town it would slow down every wall, even on a dry day.
 */
export function createPuddles(
  scene: THREE.Scene,
  solid: THREE.Material,
  noise: THREE.IUniform,
  air: Record<string, THREE.IUniform>,
  lamps: THREE.PointLight[],
) {
  /** Place and strength of the street lamps that burn. */
  const burning = lamps.map(() => new THREE.Vector4());
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    // Alpha tells how much of the stones is left to see. That of the picture, for the ink lines, stays.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.SrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      ...air,
      ...bounceUniforms,
      ...townUniforms,
      ...coating,
      lamplight: solid.userData.lamplight,
      burning: { value: burning },
      noise,
      wind,
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec3 spot;
      void main(){
        spot=position;
        vec4 mvPosition=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D noise;
      uniform float wet, frost;
      uniform vec4 burning[${lamps.length}];
      varying vec3 spot;
      #include <common>
      #include <fog_pars_fragment>
      ${skyInGLSL}
      ${bounceGLSL}
      ${puddleGLSL}
      ${shineGLSL}
      float soft(vec3 p){ return texture(noise,p).a; }
      void main(){
        float px=max(fwidth(spot.x),fwidth(spot.z));
        vec3 sightline=normalize(spot-cameraPosition);
        float pool=puddleAt(spot.xz,1.5*px), rim=puddleAt(spot.xz,.045);
        float film=.22*wet*(1.-frost);
        vec2 rings=(ringSlope(spot.xz*2.3,1.1)+ringSlope(spot.xz*3.7+4.3,1.5))*(1.-smoothstep(.03,.12,px));
        vec2 tremble=vec2(soft(vec3(spot.xz*1.7,wind.w*.11)),soft(vec3(spot.xz*1.7+.5,wind.w*.11)))-.5;
        vec3 level=normalize(vec3(0.,1.,0.)+.16*vec3(rings.x,0.,rings.y)+(.03+.05*rain)*vec3(tremble.x,0.,tremble.y));
        vec3 ray=reflect(sightline,level);
        ray.y=max(ray.y,.02);
        ray=normalize(ray);
        // Between the puddles the stones are only damp. A coarser look at the houses is enough there.
        vec4 town=bounceOn>0.?townIn(spot,ray,step(.01,pool)):vec4(0.,0.,0.,1.);
        float open=mix(town.w,1.,${SHEEN.toFixed(2)});
        vec3 seen=town.rgb*(1.-${SHEEN.toFixed(2)})+open*(town.w>.03?skyIn(ray,seaMist(ray,dusk,night)):haze*(1.-.8*night));
        // Drops throw up bright rims that catch the sky.
        seen+=haze*(.9*max(0.,dot(rings,-sightline.xz))+.25*max(0.,tremble.x+tremble.y));
        // The lamps themselves, broken up by the trembling water.
        vec3 choppy=reflect(sightline,normalize(level+.5*(level-vec3(0.,1.,0.))));
        for(int i=0;i<${lamps.length};i++){
          if(burning[i].w<=0.) continue;
          vec3 way=burning[i].xyz-spot;
          float far=length(way), hit=max(0.,dot(choppy,way/far));
          seen+=vec3(1.,.50,.18)*burning[i].w*(1.6*pow(hit,260.)+.10*pow(hit,18.))/(1.+.10*far*far);
        }
        float glance=1.-max(0.,dot(-sightline,level));
        float mirror=(.34+.66*pow(glance,1.6))*(pool*(.66+.34*rim)+film*(1.-pool));
        // Wet stones around a puddle are dark, and the middle is deeper than the rim.
        float left=(1.-.26*soakedAt(spot.xz))*(1.-.45*pool-.30*rim)*(1.-mirror);
        float clear_=1.;
        #ifdef USE_FOG
          clear_=1.-smoothstep(fogNear,fogFar,vFogDepth);
        #endif
        gl_FragColor=vec4(seen*mirror*clear_,mix(1.,left,clear_));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    layout(slabs: Slab[]) {
      mesh.geometry.dispose();
      mesh.geometry = new THREE.BufferGeometry();
      const corners = new Float32Array(slabs.flatMap((s) => s.flatMap((p) => [p.x, p.y + LIFT, p.z])));
      mesh.geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
      mesh.geometry.setIndex(slabs.flatMap((_, n) => [0, 1, 2, 0, 2, 3].map((k) => 4 * n + k)));
    },
    /** Dry streets cost nothing. */
    show(on: boolean) {
      lamps.forEach((lamp, n) => burning[n].set(...lamp.position.toArray(), lamp.intensity));
      mesh.visible = on && coating.wet.value * (1 - coating.frost.value) > 0.02 && mesh.geometry.index!.count > 0;
    },
  };
}
