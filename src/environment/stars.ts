import * as THREE from 'three';
import { rng } from '../render/kit';
import type { Clouds } from './clouds';
import { cloudsGLSL } from './skyColour';

/** Stars seen every night, and the dust of faint ones that only a dark night brings out. */
const STARS = 11000,
  DUST = 34000;
/** Each step fainter has this many times more stars, so bright ones are rare. */
const CROWDING = 3.1;
const STEPS = 6;
/** From cool red to hot blue, with how often each turns up. */
const COLOURS: [number, string][] = [
  [0.07, '#ffb27a'],
  [0.17, '#ffd2a1'],
  [0.34, '#fff0dc'],
  [0.7, '#f4f6ff'],
  [0.9, '#cfdcff'],
  [1, '#a9c2ff'],
];

/** One point of light for each star. They keep their size on screen at every zoom, as real stars do. */
export function createStars(scene: THREE.Scene, clouds: Clouds, shared: Record<string, THREE.IUniform>) {
  const random = rng(4117);
  const place: number[] = [],
    light: number[] = [],
    tint: number[] = [];
  const colour = new THREE.Color();
  for (let n = 0; n < STARS + DUST; n++) {
    const dust = n >= STARS;
    // Most faint stars crowd along the band of the Milky Way.
    const inBand = dust || random() < 0.3;
    const spread = (random() + random() + random() - 1.5) / 1.5;
    const up = inBand ? Math.sin(spread * (dust ? 0.24 : 0.6)) : random() * 2 - 1;
    const along = inBand ? (random() + random() * 0.6 - 0.8) * 2 * Math.PI : random() * 2 * Math.PI;
    const flat = Math.sqrt(1 - up * up);
    place.push(flat * Math.cos(along), flat * Math.sin(along), up);
    // Magnitude 0 is a brilliant star, 6 can just be seen.
    const magnitude = dust
      ? 6 + random() * 1.4
      : Math.max(-0.8, STEPS + Math.log(random() + 1e-6) / Math.log(CROWDING));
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
      uniform vec3 moonDir;
      uniform float seconds, night, galaxy, veil, scale;
      varying vec3 glow;
      varying float size;
      ${cloudsGLSL}
      void main(){
        vec3 d=starFrame*position;
        float h=d.y, shy=1.-smoothstep(.05,.5,h);
        // Air near the horizon dims, reddens and shakes the light.
        float power=light.x*mix(6.5,10.,galaxy)*smoothstep(.0,.2,h)*(1.-.35*shy);
        // Faint dust spreads out as the view narrows, so it may shine more there.
        power*=mix(1.,galaxy*clamp(projectionMatrix[1].y*.28,.42,1.25),light.z);
        float beat=seconds*(2.+5.*light.y);
        power*=1.+(.12+.42*shy)*sin(beat+light.y*90.)*sin(beat*.63+light.y*40.);
        power*=1.-.93*(1.-.85*galaxy)*pow(max(0.,dot(d,moonDir)),14.);
        power*=night*veil*(h>.004?1.-smoothstep(.02,.5,cloudsAt(d).a):0.);
        // Bright stars look larger, never very large.
        size=clamp(1.7+2.3*pow(power,.42),1.7,8.5);
        glow=power*mix(tint,tint*vec3(1.15,.85,.62),shy*.6);
        gl_PointSize=size*scale;
        vec4 at=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
        gl_Position=power>.0008?vec4(at.xy,at.w*.9999999,at.w):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying vec3 glow;
      varying float size;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        if(r>1.) discard;
        float px=r*size*.5;
        // A sharp point with a faint bloom round it.
        float shape=exp(-px*px*1.5)*2.1+.16*exp(-px*1.1);
        gl_FragColor=vec4(min(glow*9.,vec3(6.))*shape*(1.-r*r),1.);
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
