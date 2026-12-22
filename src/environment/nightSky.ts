import * as THREE from 'three';
import { milkyWayGLSL } from './milkyWay';

/** Quiet time between shooting stars, and how long one lasts, in seconds. */
const GAP: [number, number] = [9, 26];
const STREAK = 0.9;
/** How often the Milky Way comes out, and the most nights in a row without it. */
const GALAXY_ODDS = 0.2,
  LONGEST_WAIT = 3;
/** Where the bright middle of the Milky Way stands on such a night: straight ahead of the first view. */
const HEART = new THREE.Vector3().setFromSphericalCoords(
  1,
  THREE.MathUtils.degToRad(72),
  THREE.MathUtils.degToRad(157),
);
const LEAN = THREE.MathUtils.degToRad(24);
/** The sky turns round this pole, in radians a second. */
const POLE = new THREE.Vector3(0.75, 0.5, 0.43).normalize();
const TURN = 0.0014;

/** The moon, the Milky Way and shooting stars. The stars themselves are in stars.ts. */
export const nightGLSL = `
  uniform float streakAge;
  uniform vec3 streakFrom, streakTo;
  uniform mat3 starFrame;
  ${milkyWayGLSL}
  vec3 galaxyAt(vec3 d){
    if(galaxy<.004) return vec3(0.);
    vec3 g=d*starFrame;
    // Fine mottling, so the picture stays rich when seen up close.
    float fine=texture(noise,g*14.).a*.4+texture(noise,g*43.).a*.35+texture(noise,g*97.).b*.25;
    return milkyWayAt(g)*(.16+1.65*fine)*galaxy*.25*mix(.6,1.,smoothstep(.2,.6,inverseProjection[1].y));
  }
  vec3 moonAt(vec3 d, vec3 moonDir){
    float along=dot(d,moonDir);
    if(along<.9) return vec3(0.);
    vec3 side=normalize(cross(vec3(0.,1.,0.),moonDir)), up=cross(moonDir,side);
    vec2 p=vec2(dot(d,side),dot(d,up))/.034;
    float r=length(p);
    float seas=texture(noise,vec3(p*.17+.31,.62)).a, pits=texture(noise,vec3(p*.4,.2)).g;
    vec3 face=vec3(1.45,1.4,1.24)*(1.-.62*smoothstep(.46,.64,seas))*(.82+.3*pits)*(1.-.3*r*r);
    // Only a thin crescent on the nights of the Milky Way.
    vec3 ball=vec3(p,sqrt(max(0.,1.-r*r)));
    float lit=smoothstep(-.05,.25,dot(ball,normalize(vec3(-.86,-.34,-.42))));
    face*=mix(1.,.012+lit,galaxy);
    vec3 halo=vec3(.30,.42,.72)*(.5*exp(-max(0.,r-1.)*.75)+.16*exp(-max(0.,r-1.)*.17));
    halo*=smoothstep(.9,.98,along)*(1.-.9*galaxy);
    return mix(halo,face,1.-smoothstep(.97,1.03,r));
  }
  vec3 streakAt(vec3 d){
    if(streakAge<=0.||streakAge>=1.) return vec3(0.);
    vec3 path=streakTo-streakFrom;
    float along=dot(d-streakFrom,path)/dot(path,path), head=1.25*streakAge;
    float off=length(d-streakFrom-path*along);
    float tail=smoothstep(head-.42,head,along)*step(along,head)*step(0.,along);
    return vec3(1.1,1.25,1.5)*tail*tail*exp(-off*off*900000.)*sin(3.14159*streakAge)*1.8;
  }
`;

// eslint-disable-next-line no-restricted-properties -- passing lights in the sky never shape the town
const chance = () => Math.random();
const pointAt = (round: number, up: number, out: THREE.Vector3) =>
  out.set(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round));

/** With `always` or `never`, every night is the same: test pages ask for one or the other. */
export function createNightSky(milkyWay: THREE.Texture, plan: 'sometimes' | 'always' | 'never') {
  const uniforms = {
    milkyWay: { value: milkyWay },
    galaxy: { value: 0 },
    starFrame: { value: new THREE.Matrix3() },
    streakAge: { value: 0 },
    streakFrom: { value: new THREE.Vector3(1, 0, 0) },
    streakTo: { value: new THREE.Vector3(0, 0, 1) },
  };
  // The frame of a Milky Way night: x at its heart, the band climbing from there.
  const across = new THREE.Vector3().crossVectors(HEART, new THREE.Vector3(0, 1, 0)).normalize(),
    climb = new THREE.Vector3().crossVectors(across, HEART).applyAxisAngle(HEART, LEAN);
  const home = new THREE.Matrix4().makeBasis(HEART, climb, new THREE.Vector3().crossVectors(HEART, climb));
  /** Moves the band a little to another place, slant and stretch each time. */
  const shift = new THREE.Matrix4();
  const turned = new THREE.Matrix4();
  let left = GAP[0],
    last = 0,
    dark = false,
    clear = false,
    waited = 0,
    start = 0;

  function nightfall(seconds: number) {
    clear = plan === 'always' || (plan === 'sometimes' && (waited >= LONGEST_WAIT || chance() < GALAXY_ODDS));
    waited = clear ? 0 : waited + 1;
    if (clear && plan === 'sometimes') {
      shift.makeRotationY((chance() - 0.5) * 0.7);
      shift.multiply(new THREE.Matrix4().makeRotationAxis(HEART, chance() * 0.9 - 0.5));
    }
    // Other nights show another part of the sky.
    start = seconds - (clear || plan !== 'sometimes' ? 0 : (chance() * 2 * Math.PI) / TURN);
  }
  return {
    uniforms,
    update(seconds: number, night: number) {
      const dt = Math.min(0.1, Math.max(0, seconds - last));
      last = seconds;
      if (!dark && night > 0.02) {
        dark = true;
        nightfall(seconds);
        // Opened in the middle of the night: show it at once.
        if (night > 0.9) uniforms.galaxy.value = Number(clear);
      } else if (dark && night <= 0) dark = false;
      const wanted = clear && dark ? night : 0,
        { galaxy } = uniforms;
      galaxy.value += THREE.MathUtils.clamp(wanted - galaxy.value, -dt * 0.12, dt * 0.12);
      turned
        .makeRotationAxis(POLE, (seconds - start) * TURN - 0.15)
        .multiply(shift)
        .multiply(home);
      uniforms.starFrame.value.setFromMatrix4(turned);

      left -= dt;
      if (left <= 0 && night > 0.8) {
        left = GAP[0] + chance() * (GAP[1] - GAP[0]) + STREAK;
        const round = chance() * Math.PI * 2,
          up = 0.18 + chance() * 0.35;
        pointAt(round, up, uniforms.streakFrom.value);
        pointAt(round + (chance() < 0.5 ? -1 : 1) * (0.12 + 0.12 * chance()), up * 0.55, uniforms.streakTo.value);
        uniforms.streakAge.value = 0.001;
      } else if (uniforms.streakAge.value > 0) {
        uniforms.streakAge.value += dt / STREAK;
        if (uniforms.streakAge.value >= 1) uniforms.streakAge.value = 0;
      }
    },
  };
}
