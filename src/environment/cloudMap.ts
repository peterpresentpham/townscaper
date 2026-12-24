import * as THREE from 'three';
import { breathe, screenPass } from '../render/prepare';
import { sheetNoiseGLSL } from './sheetNoise';

const SIZE = 2048;
/** Kilometres: how wide the map is before it repeats, and what the brightest top and outline stand for. */
export const MAP = { wide: 128, top: 9, side: 4 };
/** A new map is painted in this many strips, one per frame. */
export const MAP_PIECES = 32;

/** What is on a map. How much there is of each kind of cloud, from 0 to 1, how torn they are, and how large. */
export interface Herd {
  /** Small tufts, about a kilometre wide. */
  puffs: number;
  /** Heaped clouds of a few kilometres. */
  heaps: number;
  /** Great towers. */
  towers: number;
  /** Long flat banks. */
  banks: number;
  torn: number;
  size: number;
}

/**
 * A map of all the clouds round the bay, seen from above. Every cloud is an individual: a heap of domes of its
 * own size, height and outline. Each new map is another sky. `cloudShape` gives them their volume.
 * r: height of the top above the foot, g: distance to the outline, above .5 inside, b: how torn, a: how large.
 */
export function createCloudMap(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    depthBuffer: false,
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
  });
  target.scissorTest = true;
  const uniforms = {
    seed: { value: 1 },
    many: { value: new THREE.Vector4() },
    torn: { value: 0 },
    size: { value: 1 },
  };
  const quad = screenPass(
    renderer,
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: painting,
    }),
  );
  let piece = MAP_PIECES;
  return {
    texture: target.texture,
    get ready() {
      return piece >= MAP_PIECES;
    },
    /** Starts another map. */
    begin({ puffs, heaps, towers, banks, torn, size }: Herd, seed: number) {
      uniforms.seed.value = seed;
      uniforms.many.value.set(puffs, heaps, towers, banks);
      uniforms.torn.value = torn;
      uniforms.size.value = size;
      piece = 0;
    },
    paint() {
      target.scissor.set((piece * SIZE) / MAP_PIECES, 0, SIZE / MAP_PIECES, SIZE);
      renderer.setRenderTarget(target);
      quad.render(renderer);
      renderer.setRenderTarget(null);
      breathe(renderer);
      piece++;
    },
  };
}

const painting = `
  precision highp float;
  varying vec2 at;
  uniform float seed, torn, size;
  uniform vec4 many;
  ${sheetNoiseGLSL}
  const float WIDE=${MAP.wide.toFixed(1)};
  // How deep inside an outline this place is, how high the cloud reaches, and what it is like: torn and large.
  float side=-${MAP.side.toFixed(1)}, top=0., count=1e-20;
  vec2 nature=vec2(0.);
  // Where two clouds meet, one turns into the other. A sudden change would cut them like a knife.
  void meet(float inside, float ragged, float large){
    side=max(side,inside);
    large=clamp(large,0.,1.);
    // The smaller one counts for more: folds made for a large cloud would leave nothing of it.
    float weight=exp(7.*clamp(inside,-4.,2.))/(.03+large*large);
    nature+=weight*vec2(clamp(ragged,0.,1.),large);
    count+=weight;
  }
  // Clouds of one size, at most one in every cell. \`wide\` is the least and the most half width in kilometres,
  // \`tall\` how high they pile up for their width.
  // Looks \`far\` cells round, so that no cloud nearer than the deepest \`side\` is overlooked.
  void herd(vec2 p, int far, float cells, float chance, vec2 wide, vec2 tall, float own){
    float cell=WIDE/cells;
    vec2 c=floor(p/cell);
    for(int x=-far;x<=far;x++) for(int y=-far;y<=far;y++){
      vec2 k=c+vec2(x,y), period=vec2(cells);
      vec2 dice=roll(k,period,own), more=roll(k,period,own+1.), third=roll(k,period,own+2.);
      vec2 middle=(k+.5+(dice-.5)*.8)*cell;
      // They like company: crowded in one region, few in the next.
      float crowd=smoothstep(.36,.62,cloudy(middle/WIDE,vec2(6.),seed+50.));
      if(more.x>chance*(.35+1.2*crowd)) continue;
      // Many small ones, few large ones.
      float half_=mix(wide.x,wide.y,pow(more.y,1.8))*size;
      vec2 off=p-middle;
      if(dot(off,off)>pow(half_*2.+${MAP.side.toFixed(1)},2.)) continue;
      float turn=third.x*6.2831853, slim=mix(.5,1.,third.y), height=half_*mix(tall.x,tall.y,dice.x*dice.y+.35*more.y);
      off=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*off;
      // The summit is seldom in the middle.
      vec2 summit=(roll(k,period,own+3.)-.5)*vec2(1.1,.7);
      for(int i=0;i<16;i++){
        vec2 a=roll(k,period,own+7.+float(i)), b=roll(k,period,own+37.+float(i));
        // The first is the body, the others crowd round and on top of it.
        float away=i==0?0.:sqrt(a.x)*.95, way=a.y*6.2831853;
        vec2 spot=vec2(cos(way),sin(way)*slim)*away;
        float near_=1.-smoothstep(0.,1.15,length(spot-summit));
        float round_=(i==0?.60:mix(.15,.42,b.x*b.x)*mix(1.,.85,near_))*half_;
        float gap=length(off-spot*half_), inside=round_-gap;
        meet(inside,torn+.7*(dice.x-.5),half_/3.4);
        if(inside>0.){
          // Turrets of every height, tallest at the summit and low towards the outline.
          float stem=height*near_*(i==0?.32:mix(.15,1.,b.y)*min(1.,round_/half_*3.2)), dome=sqrt(1.-gap*gap/(round_*round_))*round_;
          top=max(top,min(stem+dome*mix(1.,.75,near_),7.4));
        }
      }
    }
  }
  void main(){
    // Bent outlines, or every cloud would be a bunch of circles.
    vec2 p=(at+.006*swirl(at,vec2(24.),seed+60.)+.0022*swirl(at,vec2(96.),seed+70.))*WIDE;
    herd(p,1,10.,many.z,vec2(2.6,4.8),vec2(.6,1.35),seed+100.);
    herd(p,2,20.,many.y,vec2(1.,2.7),vec2(.45,1.25),seed+200.);
    herd(p,2,44.,many.x,vec2(.35,1.1),vec2(.3,.9),seed+300.);
    if(many.w>.01){
      // Banks: long sheets broken into rolls.
      vec2 long_=fract(seed*.37)<.5?vec2(6.,17.):vec2(17.,6.);
      vec2 q=at+.02*swirl(at,vec2(7.),seed+80.);
      float field=cloudy(q,long_,seed+90.), rolls=tufts(q,long_*4.,seed+95.);
      float inside=(field-mix(.72,.47,many.w))*16.+(rolls-.8)*1.1;
      // Outside this is no distance, so better guess too near than too far.
      if(inside<0.) inside*=.25;
      meet(inside,torn+.25,.32);
      if(inside>0.) top=max(top,(.45+.75*rolls)*(1.-exp(-1.6*inside)));
    }
    gl_FragColor=clamp(vec4(top/${MAP.top.toFixed(1)},side/${(2 * MAP.side).toFixed(1)}+.5,nature/count),0.,1.);
  }
`;
