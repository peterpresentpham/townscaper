import * as THREE from 'three';

/** How many shooting stars can be on their way at once. */
const MANY = 6;
/** Quiet time between shooting stars in seconds, on any night and at the height of a shower. */
const USUAL: Range = [9, 26],
  SHOWER: Range = [0.25, 1.7];
/** Seconds one lasts, and the share of bright ones in a shower. */
const LASTS: Range = [0.55, 1.15],
  BRIGHT = 0.16;
/** Height above the horizon, in radians, of the point they all seem to come from. */
const RADIANT_HEIGHT = 0.95;
type Range = [number, number];

export const meteorsGLSL = `
  // xyz: where one starts and ends, w: how far it has come (0 for none), and how bright it is.
  uniform vec4 meteorFrom[${MANY}], meteorTo[${MANY}];
  vec3 meteorsAt(vec3 d){
    vec3 sum=vec3(0.);
    for(int i=0;i<${MANY};i++){
      float age=meteorFrom[i].w, power=meteorTo[i].w;
      if(age<=0.) continue;
      vec3 from=meteorFrom[i].xyz, path=meteorTo[i].xyz-from;
      float along=dot(d-from,path)/dot(path,path);
      if(along<-.05 || along>1.1) continue;
      // How far beside the great circle through both ends. The straight line between them runs inside the sky.
      float off=dot(d,normalize(cross(from,path))), head=1.25*age;
      float tail=smoothstep(head-.42-.2*power,head,along)*step(along,head)*step(0.,along);
      // A needle: fine at its end, widest just behind the head.
      float thin=2600000./((.35+.75*power)*(.12+.88*tail));
      // White hot in front, blue-green where the air still glows behind it.
      vec3 hue=mix(vec3(.45,1.15,1.05),vec3(1.2,1.22,1.3),smoothstep(.55,1.,tail));
      sum+=hue*tail*tail*exp(-off*off*thin)*sin(3.14159*min(1.,age))*1.5*power;
      // The bright ones have a soft glow about their head.
      float close=length(vec2(off,(along-head)*length(path)));
      sum+=vec3(.45,.75,.80)*max(0.,power-1.)*exp(-close*close*90000.)*sin(3.14159*min(1.,age))*.55;
    }
    return sum;
  }
`;

const pointAt = (round: number, up: number, out: THREE.Vector3) =>
  out.set(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round));

/** Shooting stars: now and then a single one, and on rare nights a whole shower of them. */
export function createMeteors(chance: () => number) {
  const between = ([a, b]: Range) => a + chance() * (b - a);
  const slots = () => Array.from({ length: MANY }, () => new THREE.Vector4());
  const uniforms = { meteorFrom: { value: slots() }, meteorTo: { value: slots() } };
  const lasting = new Array<number>(MANY).fill(1);
  const from = new THREE.Vector3(),
    to = new THREE.Vector3(),
    radiant = new THREE.Vector3();
  let left = USUAL[0],
    showering = false;

  function launch(n: number, shower: number, bearing: number, half: number) {
    if (shower > 0) {
      // They fan out from one point, as rails do from the horizon. Most of them cross the part of the sky in view.
      pointAt(bearing + (chance() * 2 - 1) * half * 1.3, 0.06 + 0.42 * chance() ** 1.4, from);
      to.copy(from).multiplyScalar(from.dot(radiant)).sub(radiant).normalize();
      to.multiplyScalar(0.07 + 0.16 * chance())
        .add(from)
        .normalize();
    } else {
      const round = chance() * Math.PI * 2,
        up = 0.18 + chance() * 0.35;
      pointAt(round, up, from);
      pointAt(round + (chance() < 0.5 ? -1 : 1) * (0.12 + 0.12 * chance()), up * 0.55, to);
    }
    const bright = shower > 0 && chance() < BRIGHT;
    const power = shower <= 0 ? 1 : bright ? 1.7 + chance() : 0.35 + 0.65 * chance();
    uniforms.meteorFrom.value[n].set(from.x, from.y, from.z, 0.001);
    uniforms.meteorTo.value[n].set(to.x, to.y, to.z, power);
    lasting[n] = between(LASTS) * (bright ? 1.4 : 1);
  }
  return {
    uniforms,
    /** `shower` is 0 on most nights. `half` is half the width of the sky in view, in radians. */
    update(dt: number, night: number, shower: number, bearing: number, half: number) {
      if (shower > 0 !== showering) {
        showering = shower > 0;
        // The radiant keeps its place among the stars all night.
        pointAt(bearing + (chance() < 0.5 ? -0.5 : 0.5), RADIANT_HEIGHT, radiant);
        if (showering) left = 0;
      }
      left -= dt;
      const free = uniforms.meteorFrom.value.findIndex(({ w }) => w <= 0);
      if (left <= 0 && night > 0.8 && free >= 0) {
        launch(free, shower, bearing, half);
        left = between(shower > 0 ? SHOWER : USUAL) / Math.max(0.2, shower || 1);
      }
      uniforms.meteorFrom.value.forEach((meteor, n) => {
        if (meteor.w > 0 && (meteor.w += dt / lasting[n]) >= 1) meteor.w = 0;
      });
    },
  };
}
