import * as THREE from 'three';
import { skyInGLSL } from '../environment/skyColour';
import { waterline } from '../environment/sea';
import { CAR } from './style';
import { hazeGLSL } from './passing';
import { SPEED } from './timetable';

const num = (n: number) => (n < 0 ? `(${n.toFixed(3)})` : n.toFixed(3));
/** Seconds that water stays in the air at most. */
export const FLIGHT = 1.15;

/**
 * How water leaves the train. All of the spray shares this: a gush that goes high takes its sheet, its drops
 * and its mist along. Every gush keeps the push it was born with, so it flies like something real.
 */
const flightGLSL = `
  precision highp sampler3D;
  uniform sampler3D noise;
  uniform float power, seconds;
  // Where the plough cuts the water, from its tip (0) to its corner (1).
  vec3 edgeAt(float e, float side){
    return vec3(${num(CAR.length / 2 + 0.42)}-.62*e*e,${num(waterline - 0.03)},side*(.06+1.06*e));
  }
  // Strength of the gush that left at a moment, from 0 to 1.
  float gushAt(float e, float born, float seed){
    float slow=texture(noise,vec3(e*.10+seed,born*.33,seed*1.7)).r;
    float quick=texture(noise,vec3(e*.26+seed*2.3,born*.62,seed+.4)).g;
    return smoothstep(.22,.80,.62*slow+.48*quick);
  }
  vec3 throwAt(float e, float gush, float side){
    return power*vec3(-(5.4+1.7*e),1.6+4.1*gush*(.62+.38*e),side*(1.1+2.5*gush*(.5+.5*e)));
  }
  vec3 flyAt(vec3 from, vec3 fling, float t){
    return from+vec3(fling.x*t,fling.y*t-4.6*t*t,fling.z*t*(1.-.18*t));
  }
`;
const lightGLSL = `
  uniform vec3 tint;
  ${skyInGLSL}
  ${hazeGLSL}
  // White water lets light through: looking towards the sun it lights up.
  vec3 litWater(vec3 view, float thick){
    float through=pow(max(0.,dot(view,sunDir)),5.)*(1.-overcast)*(1.-night)*smoothstep(-.08,.05,sunDir.y);
    return tint*(1.-.24*thick)+mix(vec3(1.,.95,.84),vec3(1.,.62,.34),dusk)*through*.85*(1.-.6*thick);
  }
  float seenAt(vec3 world){ return (1.-hazeAt(world))*smoothstep(${num(waterline - 0.02)},${num(waterline + 0.1)},world.y); }
`;
/** Water covers the ink lines behind it: the finish draws them as strongly as alpha is left in the picture. */
const veil = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
} as const;

type Uniforms = Record<string, THREE.IUniform>;

/** Thin sheets that peel off the plough, tear into threads and fall. Corners hold (edge, flight time, side * layer). */
export const sheetPaint = (uniforms: Uniforms) =>
  new THREE.ShaderMaterial({
    ...veil,
    uniforms,
    vertexShader: `
      ${flightGLSL}
      varying vec4 at;
      varying vec3 world;
      void main(){
        float e=position.x, t=position.y*${num(FLIGHT)}, side=sign(position.z), layer=abs(position.z);
        float seed=layer*.317+(side>0.?.13:.0), born=seconds-t;
        float gush=gushAt(e,born,seed)*(1.12-.2*layer);
        vec3 p=flyAt(edgeAt(e,side),throwAt(e,gush,side),t);
        // The torn end of the sheet flutters.
        p.yz+=(vec2(texture(noise,vec3(e*.7,born*1.3,seed)).g,texture(noise,vec3(e*.7,born*1.3,seed+.5)).g)-.5)*t*vec2(.3,.6)*power;
        at=vec4(e,t,seed,gush);
        world=(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D noise;
      uniform float power, seconds;
      varying vec4 at;
      varying vec3 world;
      ${lightGLSL}
      void main(){
        float e=at.x, t=at.y/${num(FLIGHT)}, born=seconds-at.y;
        // Fine across the flight and long along it: water tears into threads.
        float thread=texture(noise,vec3(e*1.15+at.z,born*.55,at.z+t*.12)).g;
        float fine=texture(noise,vec3(e*2.9+at.z,born*1.5,at.z+.3+t*.2)).b;
        float cloth=.58*thread+.46*fine+.16*at.w;
        float bite=mix(.14,1.02,pow(t,.66));
        float whole=smoothstep(bite-.05,bite+.13,cloth);
        float rim=whole*(1.-smoothstep(bite+.08,bite+.26,cloth));
        float white=clamp(smoothstep(.03,.24,t)*.8+rim+.55*smoothstep(.5,.66,fine),0.,1.);
        vec3 view=normalize(world-cameraPosition);
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 bounce=reflect(view,n);
        vec3 level=normalize(vec3(bounce.x,abs(bounce.y)+.05,bounce.z));
        vec3 glass=mix(vec3(.05,.36,.42)*tint,skyIn(level,seaMist(level,dusk,night)),.35+.5*pow(1.-abs(dot(view,n)),3.));
        vec3 col=mix(glass,litWater(view,smoothstep(.55,.2,cloth)),white);
        float a=whole*mix(.42,.80,white)*(1.-smoothstep(.42,.74,t))*smoothstep(0.,.03,t);
        // Seen edge-on a sheet would look like a ribbon.
        a*=mix(1.,smoothstep(.08,.45,abs(dot(view,n))),smoothstep(.12,.35,t));
        a*=smoothstep(.04,.4,power)*seenAt(world);
        if(a<.004) discard;
        gl_FragColor=vec4(col,a);
      }`,
  });

/** What drops and mist have in common: `root` is place along the plough or a wheel, chance, size and side. */
const bornGLSL = `
  attribute vec4 root;
  attribute vec3 wild;
  varying vec2 at;
  varying float life, chance;
  varying vec3 world;
  // Wheels are given as 10 + their place along the carriage.
  bool wheel;
  float gush, age;
  vec3 from, fling;
  void birth(float span){
    chance=root.y;
    life=fract(seconds/span+root.y*17.31);
    age=life*span;
    wheel=root.x>4.;
    float e=wheel?.8:root.x, born=seconds-age, seed=.317+(root.w>0.?.13:.0)+(wheel?root.x*.21:0.);
    gush=gushAt(e,born,seed);
    from=wheel?vec3(root.x-10.,${num(waterline)},root.w*1.02):edgeAt(e,root.w);
    fling=wheel?power*vec3(-(3.6+1.8*wild.x),.8+2.5*gush*(.4+wild.y),root.w*(.5+1.7*wild.z)):throwAt(e,gush,root.w);
  }
`;

export const dropPaint = (uniforms: Uniforms) =>
  new THREE.ShaderMaterial({
    ...veil,
    uniforms,
    vertexShader: `
      ${flightGLSL}
      ${bornGLSL}
      void main(){
        at=position.xy*2.;
        birth(.55+.6*root.y);
        fling*=vec3(.86+.3*wild.x,.72+.62*wild.y*wild.y,.55+.95*wild.z);
        world=(modelMatrix*vec4(flyAt(from,fling,age),1.)).xyz;
        vec4 eye=viewMatrix*vec4(world,1.);
        // Drawn out along its way over the sea, as in a photograph.
        vec3 go=vec3(${num(SPEED)}*power+fling.x,fling.y-9.2*age,fling.z);
        vec2 way=(modelViewMatrix*vec4(go,0.)).xy;
        vec2 dir=normalize(way+1e-4);
        // Never thinner than about a pixel, but then fainter.
        float size=root.z*smoothstep(.12,.45,gush), least=.0011*-eye.z;
        chance=min(1.,size/least);
        size=max(size,least)*step(.0001,size);
        eye.xy+=dir*position.x*size*(1.+.42*length(way))+vec2(-dir.y,dir.x)*position.y*size;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform float power;
      varying vec2 at;
      varying float life, chance;
      varying vec3 world;
      ${lightGLSL}
      void main(){
        float r=length(at);
        float a=(1.-smoothstep(.55,1.,r))*chance*smoothstep(.02,.10,life)*(1.-smoothstep(.75,1.,life));
        a*=.9*smoothstep(.05,.5,power)*seenAt(world);
        if(a<.004) discard;
        gl_FragColor=vec4(litWater(normalize(world-cameraPosition),.35*r)*1.06,a);
      }`,
  });

/** Clouds of the finest drops: they rise with the gush, hang and thin out. */
export const mistPaint = (uniforms: Uniforms) =>
  new THREE.ShaderMaterial({
    ...veil,
    uniforms,
    vertexShader: `
      ${flightGLSL}
      ${bornGLSL}
      void main(){
        at=position.xy*2.;
        birth(.9+.8*root.y);
        // The air soon stops it.
        float slowed=(1.-exp(-2.6*age))/2.6;
        fling*=vec3(1.,.50+.4*wild.y,.9+.7*wild.z);
        vec3 p=from+vec3(fling.x*mix(slowed,age,.75),fling.y*slowed-.9*age*age,fling.z*slowed);
        world=(modelMatrix*vec4(p,1.)).xyz;
        vec4 eye=viewMatrix*vec4(world,1.);
        float size=root.z*(.30+1.25*sqrt(life))*(.55+.75*gush);
        eye.xy+=position.xy*size;
        world.y+=position.y*size;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D noise;
      uniform float power, seconds;
      varying vec2 at;
      varying float life, chance;
      varying vec3 world;
      ${lightGLSL}
      void main(){
        float r=length(at);
        vec3 q=vec3(at*.13+chance*vec2(7.1,3.7),chance+life*.22);
        float puff=.6*texture(noise,q).r+.4*texture(noise,q*2.7).g;
        float body=smoothstep(.34,1.05,(1.-r*r)*.95+(puff-.5)*1.25);
        float a=body*(1.-smoothstep(.8,1.,r))*.27*smoothstep(0.,.16,life)*pow(1.-life,1.2);
        a*=smoothstep(.1,.6,power)*seenAt(world);
        if(a<.003) discard;
        gl_FragColor=vec4(litWater(normalize(world-cameraPosition),.5*(.5-.5*at.y)),a);
      }`,
  });
