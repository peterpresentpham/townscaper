import * as THREE from 'three';
import { rng } from '../render/kit';
import type { Clouds } from './clouds';
import { nightLensGLSL } from './nightLens';
import { cloudsGLSL } from './skyColour';

/** Stars seen every night, and the dust of faint ones that only a dark night brings out. */
const STARS = 7000,
  DUST = 22000;
/** Small tight families of stars, like the Pleiades, and how many stars are in each. */
const FAMILIES = 9,
  FAMILY = 22;
/** Regions rich in stars and dark empty ones, and what is left between them. */
const RICH = 16,
  EMPTY = 14,
  LEAST = 0.045;
/** Each step fainter has this many times more stars, so bright ones are rare. */
const CROWDING = 3.1;
const STEPS = 6;
/**
 * From cool red giants (3,000 K) to hot blue ones (over 20,000 K), with how often each turns up among the
 * stars the eye can see. A little stronger than real light, as photographers bring them out.
 */
const COLOURS: [number, string][] = [
  [0.07, '#ff7a3c'],
  [0.23, '#ffa257'],
  [0.36, '#ffd08a'],
  [0.5, '#fff3df'],
  [0.72, '#c4d8ff'],
  [0.92, '#86adff'],
  [1, '#6a90ff'],
];

/** A patch of sky: where it is, how wide (as the cosine falls off), and how much it adds or takes. */
interface Patch {
  at: THREE.Vector3;
  narrow: number;
  weight: number;
}
/** Stars are not spread evenly: this says how readily one stands at a place, from 0 to 1. */
function createCrowd(random: () => number) {
  const patch = (narrow: number, weight: number): Patch => {
    const up = random() * 2 - 1,
      round = random() * 2 * Math.PI,
      flat = Math.sqrt(1 - up * up);
    return { at: new THREE.Vector3(flat * Math.cos(round), flat * Math.sin(round), up), narrow, weight };
  };
  const rich = Array.from({ length: RICH }, () => patch(5 + 45 * random() ** 2, 0.35 + 0.65 * random())),
    empty = Array.from({ length: EMPTY }, () => patch(4 + 14 * random(), 0.75 + 0.25 * random()));
  const reach = ({ at, narrow, weight }: Patch, x: number, y: number, z: number) =>
    weight * Math.exp((at.x * x + at.y * y + at.z * z - 1) * narrow);
  return (x: number, y: number, z: number) => {
    let much = LEAST;
    for (const p of rich) much += reach(p, x, y, z);
    for (const p of empty) much *= 1 - reach(p, x, y, z);
    return Math.min(1, much);
  };
}

/** One point of light for each star. They keep their size on screen at every zoom, as real stars do. */
export function createStars(scene: THREE.Scene, clouds: Clouds, shared: Record<string, THREE.IUniform>) {
  const random = rng(4117);
  const place: number[] = [],
    light: number[] = [],
    tint: number[] = [];
  const colour = new THREE.Color(),
    crowd = createCrowd(random);
  /** Tries places until one is taken. `even` is the share of places taken no matter how empty it is there. */
  function settle(dust: boolean, even: number) {
    for (;;) {
      // Most faint stars crowd along the band of the Milky Way.
      const inBand = dust || random() < 0.22;
      const spread = (random() + random() + random() - 1.5) / 1.5;
      const up = inBand ? Math.sin(spread * (dust ? 0.24 : 0.6)) : random() * 2 - 1;
      // The dust gathers round the heart, as the glow of the band does.
      const along = dust
        ? (random() + random() + random() - 1.5) * 0.95
        : inBand
          ? (random() + random() * 0.6 - 0.8) * 2 * Math.PI
          : random() * 2 * Math.PI;
      const flat = Math.sqrt(1 - up * up),
        at = new THREE.Vector3(flat * Math.cos(along), flat * Math.sin(along), up);
      if (random() < even + (1 - even) * crowd(at.x, at.y, at.z)) return at;
    }
  }
  const middle = new THREE.Vector3();
  for (let n = 0; n < STARS + FAMILIES * FAMILY + DUST; n++) {
    const member = n - STARS,
      dust = member >= FAMILIES * FAMILY,
      family = member >= 0 && !dust;
    // Magnitude 0 is a brilliant star, 6 can just be seen.
    const magnitude = dust
      ? 6 + random() * 1.4
      : family
        ? 3.4 + 2.6 * random() ** 0.6
        : Math.max(-0.6, STEPS + Math.log(random() + 1e-6) / Math.log(CROWDING));
    if (family) {
      if (member % FAMILY === 0) middle.copy(settle(false, 0));
      const loose = () => (random() + random() + random() - 1.5) * 0.045;
      const at = new THREE.Vector3(loose(), loose(), loose()).add(middle).normalize();
      place.push(at.x, at.y, at.z);
    } else {
      // The brightest are near us, and stand anywhere.
      const at = settle(dust, dust ? 0.5 : magnitude < 2 ? 0.5 : 0);
      place.push(at.x, at.y, at.z);
    }
    // The eye evens out part of the difference between bright and faint.
    light.push(Math.pow(2.512, -0.84 * magnitude), random(), dust ? 1 : 0);
    const pick = random();
    colour.set(COLOURS.find(([share]) => pick <= share)![1]);
    tint.push(colour.r, colour.g, colour.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  geometry.setAttribute('light', new THREE.Float32BufferAttribute(light, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  const uniforms = { ...clouds.uniforms, ...shared, scale: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 light, tint;
      uniform mat3 starFrame;
      uniform vec3 starShuffle;
      uniform vec3 moonDir;
      uniform float seconds, night, galaxy, veil, scale;
      varying vec3 glow, core;
      varying float size, flare;
      ${nightLensGLSL}
      ${cloudsGLSL}
      void main(){
        // The dust stays on the band and round its heart. All others may stand anywhere along it.
        float turn=starShuffle.x*(1.-light.z);
        vec3 place=vec3(mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*position.xy,position.z)*vec3(1.,starShuffle.yz);
        vec3 s=starFrame*place, d=intoPicture(s,light.z);
        float h=s.y, shy=1.-smoothstep(.08,.6,h);
        // Air near the horizon dims, reddens and shakes the light.
        float power=light.x*mix(3.9,6.4,galaxy)*smoothstep(.0,.26,h)*(1.-.35*shy)*mix(1.,.34*galaxy,light.z);
        float beat=seconds*(2.+5.*light.y);
        power*=1.+(.10+.34*shy)*sin(beat+light.y*90.)*sin(beat*.63+light.y*40.);
        power*=1.-.93*(1.-.85*galaxy)*pow(max(0.,dot(d,moonDir)),14.);
        // The lens draws the sky together. Leave stars out to match, or they would cover it.
        float kept=pow(nightLens.y*nightLens.z,-.36*(1.-.6*light.z))*(1.-.35*galaxy*(1.-light.z));
        power*=step(fract(light.y*57.31),kept)*mix(.72,1.,kept);
        float far;
        power*=night*veil*(h>.004?1.-smoothstep(.02,.5,cloudsAt(d,3,far).a):0.);
        // Only bright stars are strong enough to flare in a lens or an eye.
        flare=pow(smoothstep(.35,8.,power),.8);
        size=1.4+2.9*sqrt(min(power,2.))+42.*flare;
        vec3 hue=mix(tint,tint*vec3(1.2,.8,.5),shy*.5);
        // Low bright stars flash in all colours, because the air bends each one a little differently.
        float shake=beat*1.7+light.y*60.;
        hue*=1.+.5*shy*flare*sin(shake+vec3(0.,2.1,4.2));
        glow=power*hue;
        // Too bright for film: the middle burns out to white, the colour is left in the glow around it.
        core=power*mix(hue,vec3(1.),smoothstep(.4,5.,power)*.45);
        // On a narrow screen the stars stand much closer together, so each one is smaller.
        gl_PointSize=max(1.5,size*scale*min(1.,sqrt(5./nightLens.y)));
        vec4 at=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
        gl_Position=power>.0008?vec4(at.xy,at.w*.9999999,at.w):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying vec3 glow, core;
      varying float size, flare;
      float ray(vec2 p, float reach){ return exp(-abs(p.y)*1.9)*exp(-abs(p.x)/reach); }
      void main(){
        vec2 p=(gl_PointCoord-.5)*size;
        float r=length(p), rim=1.-smoothstep(.7,1.,r/size*2.);
        if(rim<=0.) discard;
        vec3 light=min(core*9.,vec3(7.))*exp(-r*r*1.35)*2.1+min(glow*9.,vec3(5.))*.13*exp(-r*1.0);
        if(flare>.002){
          // Coloured glow, as through a soft filter.
          light+=glow*flare*(.60*exp(-r*.50)+.05*exp(-r*.17));
          // Rays: four long ones, four short ones between them, and a crown of fine needles.
          float reach=1.2+7.5*flare;
          vec2 q=mat2(.9703,.2419,-.2419,.9703)*p, k=mat2(.7071,.7071,-.7071,.7071)*q;
          float rays=ray(q,reach)+ray(q.yx,reach*.8)+.5*(ray(k,reach*.36)+ray(k.yx,reach*.42));
          float a=atan(p.y,p.x);
          float needles=pow(.5+.5*sin(a*17.+3.*sin(a*5.)),6.)*exp(-r/(1.+2.2*flare))*smoothstep(.6,2.5,r);
          // Light of longer waves is thrown further out.
          vec3 fan=mix(vec3(.75,.95,1.3),vec3(1.35,.85,.6),smoothstep(.2,1.6,r/reach));
          light+=(mix(glow,core,.4)*rays*.55+glow*needles*.22)*fan*(.3+.7*flare);
        }
        gl_FragColor=vec4(light*rim,1.);
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = -1;
  scene.add(points);
  return {
    points,
    /** `height` is the height of the picture in pixels. */
    update(height: number) {
      uniforms.scale.value = Math.max(1, height / 900);
    },
  };
}
