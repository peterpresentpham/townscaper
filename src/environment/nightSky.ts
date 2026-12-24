import * as THREE from 'three';
import { auroraGLSL, createAurora } from './aurora';
import { milkyWayGLSL, type MilkyWay } from './milkyWay';
import { aimLens, facing, halfAcross, nightLensGLSL } from './nightLens';

/** How often the Milky Way comes out, and the most nights in a row without it. */
const GALAXY_ODDS = 0.2,
  LONGEST_WAIT = 3;
/**
 * On such a night the Milky Way rises from the sea beside the town as one leaning column, and fades out
 * high up. Degrees: how steeply it rises and how high its bright heart stands. `aside` is the place of its
 * foot, from the middle of the picture (0) to its edge (1). The test pages use the middle of each range.
 */
const COLUMN = { steep: 58, heart: 23, aside: 0.78 };
/** How far each of these may lie below and above that on other nights. */
const VARIED = { steep: [-10, 10], heart: [-5, 5], aside: [-0.2, 0.06] };
/** The sky turns round this pole, in radians a second. */
const POLE = new THREE.Vector3(0.75, 0.5, 0.43).normalize();
const TURN = 0.0014;
/** How bright the Milky Way is behind a shower of shooting stars. */
const BEHIND = 0.7;
/** The column hardly turns at all, so that it keeps its place until morning. */
const COLUMN_TURN = 0.0002;

/** The moon, the Milky Way and northern lights. The stars are in stars.ts, shooting stars in meteors.ts. */
export const nightGLSL = `
  uniform mat3 starFrame;
  ${nightLensGLSL}
  ${milkyWayGLSL}
  ${auroraGLSL}
  // s is a place in the sky, already seen through the lens.
  vec3 galaxyAt(vec3 s){
    if(galaxy<.004) return vec3(0.);
    vec3 g=s*starFrame;
    // Fine mottling, so the picture stays rich when seen up close.
    float fine=texture(noise,g*9.).a*.5+texture(noise,g*23.).a*.5;
    return milkyWayAt(g)*(.70+.6*fine)*galaxy*.50;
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
`;

// eslint-disable-next-line no-restricted-properties -- passing lights in the sky never shape the town
export const chance = () => Math.random();
const pointAt = (round: number, up: number, out: THREE.Vector3) =>
  out.set(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round));

/** On which nights the Milky Way comes out, and whether it looks different each time. Test pages need it not to. */
export interface NightPlan {
  galaxy: 'sometimes' | 'always' | 'never';
  varied: boolean;
  /** Whether shooting stars will rain tonight. The sky is then full of stars, with a faint Milky Way. */
  shower?: () => boolean;
}
export function createNightSky(milkyWay: MilkyWay, plan: NightPlan) {
  const lights = createAurora();
  const uniforms = {
    nightLens: { value: new THREE.Vector3(0, 1, 1) },
    nightView: { value: 0 },
    milkyWay: { value: milkyWay.texture },
    galaxy: { value: 0 },
    starFrame: { value: new THREE.Matrix3() },
    /** Moves the stars about in that frame: a turn round its pole, and which sides are swapped. */
    starShuffle: { value: new THREE.Vector3(0, 1, 1) },
    ...lights.uniforms,
  };
  /** The frame of the Milky Way: x at its heart, y along the band, z at its pole. */
  const home = new THREE.Matrix4();
  const heart = new THREE.Vector3(),
    along = new THREE.Vector3();
  const turned = new THREE.Matrix4();
  let last = 0,
    dark = false,
    clear = false,
    starry = false,
    waited = 0,
    start = 0,
    turn = TURN;

  /** The foot stands `aside` of this bearing, to the right if that is more than 0. The column leans inwards. */
  function raise(bearing: number, column: typeof COLUMN, aside: number) {
    const [steep, high] = [column.steep, column.heart].map(THREE.MathUtils.degToRad);
    const side = Math.sign(aside),
      at = bearing + aside,
      foot = pointAt(at, 0, new THREE.Vector3()),
      rise = new THREE.Vector3(-Math.sin(at), 0, Math.cos(at)).multiplyScalar(-side * Math.cos(steep));
    rise.y = Math.sin(steep);
    const way = Math.asin(Math.sin(high) / Math.sin(steep));
    heart.copy(foot).multiplyScalar(Math.cos(way)).addScaledVector(rise, Math.sin(way));
    along.copy(foot).multiplyScalar(-Math.sin(way)).addScaledVector(rise, Math.cos(way));
    home.makeBasis(heart, along, new THREE.Vector3().crossVectors(heart, along));
  }
  function nightfall(seconds: number, bearing: number, half: number) {
    const { galaxy, varied } = plan;
    clear = galaxy === 'always' || (galaxy === 'sometimes' && (waited >= LONGEST_WAIT || chance() < GALAXY_ODDS));
    waited = clear ? 0 : waited + 1;
    starry = clear || !!plan.shower?.();
    if (starry) milkyWay.finish();
    const column = { ...COLUMN },
      side = () => (varied && chance() < 0.5 ? -1 : 1);
    if (varied) {
      for (const key of ['steep', 'heart', 'aside'] as const)
        column[key] += THREE.MathUtils.lerp(VARIED[key][0], VARIED[key][1], chance());
      uniforms.starShuffle.value.set(chance() * 2 * Math.PI, side(), side());
    }
    raise(bearing, column, column.aside * half * side());
    uniforms.nightLens.value.x = bearing;
    turn = starry ? COLUMN_TURN : TURN;
    // Other nights show another part of the sky.
    start = seconds - (starry || !varied ? 0 : (chance() * 2 * Math.PI) / TURN);
  }
  return {
    uniforms,
    /** Whether the Milky Way comes out this night. Known from nightfall on. */
    get galaxyTonight() {
      return clear && dark;
    },
    /** Another Milky Way at once, as if a new night began. */
    renew() {
      milkyWay.renew();
      dark = false;
    },
    /** `events` are the rare things a night may bring, each from 0 to 1. */
    update(seconds: number, night: number, camera: THREE.PerspectiveCamera, events: { aurora: number }) {
      const dt = Math.min(0.1, Math.max(0, seconds - last));
      last = seconds;
      aimLens(uniforms.nightLens.value, camera);
      uniforms.nightView.value = facing(camera);
      if (!dark && night > 0.02) {
        dark = true;
        nightfall(seconds, facing(camera), halfAcross(uniforms.nightLens.value, camera));
        // Opened in the middle of the night: show it at once.
        if (night > 0.9) uniforms.galaxy.value = clear ? 1 : starry ? BEHIND : 0;
      } else if (dark && night <= 0) {
        dark = false;
        // By day nobody sees it, so there is time to paint the next one.
        if (starry) milkyWay.renew();
      } else if (!dark) milkyWay.work();
      // Northern lights have the sky to themselves.
      const wanted = clear && dark ? night : 0,
        behind = starry && dark ? night * BEHIND : 0,
        { galaxy } = uniforms;
      galaxy.value += THREE.MathUtils.clamp(
        Math.max(wanted, behind) * (1 - events.aurora) - galaxy.value,
        -dt * 0.12,
        dt * 0.12,
      );
      turned.makeRotationAxis(POLE, (seconds - start) * turn).multiply(home);
      uniforms.starFrame.value.setFromMatrix4(turned);

      lights.update(events.aurora * night, facing(camera));
    },
  };
}
