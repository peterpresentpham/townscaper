import * as THREE from 'three';
import { GAUGE, GOING, COMING, SLEEPER_GAP, STATION_X, TRACK_Z } from './track.ts';

/**
 * The train as the shaders see it. x and y: how far along the line its nose and its tail are,
 * z: how hard it stirs the water, from 0 to 1, w: 1 while it is on the line at all.
 */
export const passing = { train: { value: new THREE.Vector4() } };

/** Units in front of the nose, and behind the tail, between which the line comes out of nothing. */
const AHEAD = [42, 88],
  BEHIND = [22, 62];

/** How much of a thing on the line is there, from 0 to 1. The same as `presentAt` in the shaders. */
export function presence(s: number) {
  const [nose, tail, , on] = passing.train.value.toArray(),
    { smoothstep } = THREE.MathUtils;
  return on * (1 - smoothstep(s - nose, AHEAD[0], AHEAD[1])) * (1 - smoothstep(tail - s, BEHIND[0], BEHIND[1]));
}

const num = (n: number) => (n < 0 ? `(${n.toFixed(3)})` : n.toFixed(3));

/** Needs a float `s`, the way along the line. `late` holds back what should appear last. */
export const presenceGLSL = `
  uniform vec4 train;
  float presentAt(float s, float late){
    return train.w*(1.-smoothstep(${num(AHEAD[0])},${num(AHEAD[1])},s-train.x+late))
      *(1.-smoothstep(${num(BEHIND[0])},${num(BEHIND[1])},train.y-s+late));
  }
`;

/** The line drawn into the sea: rails under the surface, and the water the train pushes aside. */
export const wakeGLSL = `
  ${presenceGLSL}
  // How far along the line a place is, and how far beside it. \`out_\` points away from the line.
  vec2 trackAt(vec2 p, out vec2 out_){
    float right=p.x-${num(STATION_X + COMING.straight)}, left=${num(STATION_X - GOING.straight)}-p.x;
    out_=vec2(0.,-1.);
    if(right<=0. && left<=0.) return vec2(${num(STATION_X)}-p.x,${num(TRACK_Z)}-p.y);
    float radius=right>0.?${num(COMING.radius)}:${num(GOING.radius)};
    vec2 q=vec2(max(right,left),p.y-${num(TRACK_Z)}+radius);
    float bend=atan(q.x,q.y), r=length(q);
    out_=-vec2(right>0.?q.x:-q.x,q.y)/r;
    return vec2(right>0.?-(${num(COMING.straight)}+radius*bend):${num(GOING.straight)}+radius*bend,radius-r);
  }
  // Water level, \`u\` behind the nose and \`a\` to the side: a ridge that runs outwards, and ripples in its lee.
  float ridge(float u, float a){
    if(u<-1.2) return 0.;
    float back=max(u,0.), x=a-1.25-.34*back, wide=.42+.022*back;
    float crest=exp(-x*x/(wide*wide));
    float lee=smoothstep(.3,-.6,x)*exp(x*.42/(1.+.05*back))*cos(x*(5.4/(1.+.035*back)))*.55;
    return (crest+lee)*smoothstep(-1.2,.6,u)*exp(-back/46.);
  }
  float wakeAt(float u, float a, float long_){ return .26*(ridge(u,a)+.45*ridge(u-long_*.5,a)+.6*ridge(u-long_,a)); }
  // Rails and sleepers. x: how much of the bottom they hide, yzw: their colour.
  vec4 railsAt(vec2 at){
    float blur=max(fwidth(at.y),.004), blurS=max(fwidth(at.x),.004);
    float rail=1.-smoothstep(.055-blur,.055+blur,abs(abs(at.y)-${num(GAUGE)}));
    float beam=(1.-smoothstep(.15-blurS,.15+blurS,abs(fract(at.x/${num(SLEEPER_GAP)})-.5)*${num(SLEEPER_GAP)}))
      *(1.-smoothstep(1.04-blur,1.04+blur,abs(at.y)))*(1.-smoothstep(.35,.9,blurS));
    float bed=.42*(1.-smoothstep(1.1,2.1,abs(at.y)));
    vec3 col=mix(vec3(.05,.17,.19),vec3(.035,.085,.10),beam);
    return vec4(max(bed,max(rail,.9*beam)),mix(col,vec3(.34,.50,.50),rail));
  }
`;
