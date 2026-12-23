import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { depthGLSL, TILE } from './calm';

/** Pixels from which shade in a gap still counts, and the same for a view from close by. */
export const REACH = { usual: 64, close: 26 };
/** Two samples on a plane cancel out, but for the rounding to whole pixels. Further out it leaves no shade. */
const ROUNDING = 7;
/** Pixels of the small picture lie on another surface when they are this many units of a pixel nearer or farther. */
const APART = 8;

/** What the small picture and `finish.ts` share. Needs `calmMap`, `high` and `pixel`. */
export const creasesGLSL = `
  ${depthGLSL}
  float backdrop;
  float rawDistance(vec2 uv){ return distanceOf(texture2D(depthMap,uv).r); }
  // The sea is cut off by the far plane, just below the sky. Flatten everything out
  // there into one backdrop, or the cut is mistaken for an edge and drawn as a line.
  float distanceAt(vec2 uv){ return min(rawDistance(uv),backdrop); }
  float reachAt(float closeUp){ return mix(${REACH.usual.toFixed(1)},${REACH.close.toFixed(1)},closeUp); }
  // Pairs of samples worth taking. Far away, in the sky and out on open water there is little or no shade.
  int looksAt(float raw, float far, vec2 calm, float unit, float closeUp){
    int taps=high?16:8;
    if(raw/far>=.78 || calm.g>.5) return 0;
    if(calm.r<=.5) return taps;
    return min(taps,int(ceil(${ROUNDING.toFixed(1)}*float(taps)/min(1.18/unit,reachAt(closeUp))-.55)));
  }
  // Shade in the gaps. Two samples on opposite sides cancel out the slope of a plane.
  float creasesAt(vec2 at, float d, float unit, float closeUp, int looks){
    float sum=0., taps=high?16.:8., radius=min(1.18,unit*reachAt(closeUp));
    for(int i=0;i<16;i++){
      if(i>=looks) break;
      float a=float(i)*2.39996323;
      // Distribute samples inside the footprint instead of stacking them on its rim.
      float fraction=(float(i)+.55)/taps, r=max(1.5*unit,radius*fraction);
      vec2 offset=vec2(cos(a),sin(a))*pixel*r/unit;
      if(any(greaterThan(abs(offset),min(at,1.-at)))) continue;
      vec2 delta=d-vec2(distanceAt(at+offset),distanceAt(at-offset));
      vec2 slope=delta/sqrt(delta*delta+r*r);
      slope*=1.-smoothstep(.7,2.,max(abs(delta.x),abs(delta.y)));
      sum+=max(0.,slope.x+slope.y-.08)*(1.-.72*fraction*closeUp);
    }
    return sum;
  }
`;

/** Spreads the small picture along each surface. Needs the code above. */
export const spreadGLSL = `
  uniform highp sampler2D creaseMap;
  uniform bool spread;
  float shadeAt(vec2 at, float d, float unit, float closeUp, int looks){
    if(looks==0) return 0.;
    float weight=0., total=0.;
    if(spread){
      vec2 spot=(gl_FragCoord.xy-.5)*.5, part=fract(spot);
      ivec2 base=ivec2(floor(spot)), last=textureSize(creaseMap,0)-1;
      for(int n=0;n<4;n++){
        ivec2 q=ivec2(n&1,n>>1);
        vec2 there=texelFetch(creaseMap,min(base+q,last),0).rg;
        float w=(q.x==1?part.x:1.-part.x)*(q.y==1?part.y:1.-part.y)*max(0.,1.-abs(there.g-d)/(${APART.toFixed(1)}*unit));
        weight+=w;
        total+=w*there.r;
      }
    }
    // Along edges nothing nearby belongs to the same surface, so there it is worked out in full.
    return weight>.2 ? total/weight : creasesAt(at,d,unit,closeUp,looks);
  }
`;

/**
 * Works out the shade in the gaps for every second pixel each way. It is soft, so nobody can tell, and it is
 * by far the most work of the finish: up to 32 looks at the depth for each pixel.
 */
export function createCreases(renderer: THREE.WebGLRenderer, shared: Record<string, THREE.IUniform>) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    depthBuffer: false,
    type: THREE.FloatType,
    format: THREE.RGFormat,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: shared,
      vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      // r: shade, g: distance.
      fragmentShader: `
      uniform sampler2D calmMap;
      uniform vec2 pixel;
      uniform bool high;
      ${creasesGLSL}
      void main(){
        ivec2 here=ivec2(gl_FragCoord.xy)*2;
        vec2 at=(vec2(here)+.5)*pixel;
        float far=farPlane(), raw=rawDistance(at);
        backdrop=.8*far;
        float d=min(raw,backdrop), unit=2.*inverseProjection[1].y*d*pixel.y;
        float closeUp=1.-smoothstep(.003,.013,unit);
        int looks=looksAt(raw,far,texelFetch(calmMap,here/${TILE},0).rg,unit,closeUp);
        gl_FragColor=vec4(creasesAt(at,d,unit,closeUp,looks),d,0.,1.);
      }`,
    }),
  );
  /** Without exact numbers in pictures, every pixel is worked out in full. */
  const spread = renderer.extensions.has('EXT_color_buffer_float');
  return {
    uniforms: { creaseMap: { value: target.texture }, spread: { value: spread } },
    render(width: number, height: number) {
      if (!spread) return;
      target.setSize(Math.ceil(width / 2), Math.ceil(height / 2));
      renderer.setRenderTarget(target);
      quad.render(renderer);
    },
  };
}
