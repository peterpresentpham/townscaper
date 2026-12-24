import * as THREE from 'three';
import type { Clouds } from './clouds';
import { cloudsGLSL } from './skyColour';

/**
 * Shooting stars, after photographs of whole showers (Geminids over Kitt Peak, and others). Each is a needle: a
 * straight line pointed at both ends and widest a little past its middle. All of it glows for a moment after it was
 * drawn; one with a bright head and a dim tail looks like a drop of rain. They fan out from one point in the
 * picture: short beside it, long far from it. Most are faint and small among the stars, a few stand out.
 */

/** Most of them in the sky at once, and pieces of the ribbon each is drawn on. */
const MANY = 240,
  PIECES = 12;
type Range = [number, number];
/** Quiet time between shooting stars in seconds, on any night. */
const USUAL: Range = [9, 24];
/** How many a second light up in a wide picture at the height of a shower. They come in waves. */
const SHOWER: Range = [20, 48],
  WAVE = 9;
/** Length as a share of the distance from the radiant, and the shortest and longest in radians. */
const REACH: Range = [0.08, 0.6],
  LENGTH: Range = [0.012, 0.15],
  /** Length in radians of a single one. */
  ALONE: Range = [0.05, 0.13];
/** Brightness. 1 is as bright as the stars that stand out. Few are bright. */
const POWER: Range = [0.24, 1.3],
  ALONE_POWER: Range = [0.8, 1.5];
/** Now and then one outshines all others: seconds between two, its brightness, and how far from the radiant. */
const BRILLIANT = { every: [9, 17] as Range, power: [1.9, 2.5] as Range, far: [0.13, 0.32] as Range };
/** Seconds that one burns, and until its last light is gone. */
const BURNS: Range = [0.22, 0.75],
  FADES = 1.6;
/** Half the width of the sky in view on a wide screen, in radians. A narrow one shows fewer and shorter ones. */
const WIDE = 0.36;
/** They light up between these heights above the horizon, in radians. The lower, the farther away. */
const HEIGHT: Range = [0.05, 0.38],
  LOWEST = 0.025;
/** Where they all seem to come from: height above the horizon in radians, and how far aside at most in the view. */
const RADIANT = { up: [0.24, 0.32] as Range, aside: 0.4 };
/** Share of single ones that appear where the player looks. */
const IN_VIEW = 0.6;

/**
 * All of a shower are crumbs of one comet, made of the same stuff, so they share one colour. Each shower has its
 * own, in three shades from deep to pale.
 */
const THEMES = [
  // Blue, green as from magnesium, gold as from sodium, violet as from calcium, rose, and silver.
  ['#2a74ff', '#5c9dff', '#b4d2ff'],
  ['#1fd08a', '#5fe3ae', '#c2f5de'],
  ['#ffa92e', '#ffc766', '#ffe6b8'],
  ['#8f5cff', '#b48cff', '#dccaff'],
  ['#ff5c94', '#ff8fb4', '#ffd0de'],
  ['#a9c2ee', '#d3e0fa', '#ffffff'],
];
/** Single ones on other nights are silver. */
const SILVER = THEMES[5];

const pointAt = (round: number, up: number, out: THREE.Vector3) =>
  out.set(Math.cos(up) * Math.cos(round), Math.sin(up), Math.cos(up) * Math.sin(round));

interface Meteor {
  /** Seconds since it lit up, and until it has burnt out. */
  age: number;
  lasts: number;
}

function createShape() {
  const spots: number[] = [],
    index: number[] = [];
  for (let n = 0; n <= PIECES; n++) {
    for (const side of [-1, 1]) spots.push(n / PIECES, side, 0);
    if (n < PIECES) index.push(2 * n, 2 * n + 1, 2 * n + 2, 2 * n + 1, 2 * n + 3, 2 * n + 2);
  }
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  shape.setIndex(index);
  return shape;
}

export function createMeteors(
  scene: THREE.Scene,
  clouds: Clouds,
  shared: Record<string, THREE.IUniform>,
  chance: () => number,
) {
  const between = ([a, b]: Range, share = chance()) => a + share * (b - a);
  const shape = createShape();
  const attribute = (name: string, size: number) => {
    const made = new THREE.InstancedBufferAttribute(new Float32Array(MANY * size), size);
    made.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute(name, made);
    return made;
  };
  const from = attribute('from', 4),
    turn = attribute('turn', 4),
    own = attribute('own', 4),
    burns = attribute('burns', 1);
  const uniforms = {
    ...clouds.uniforms,
    ...shared,
    picture: { value: new THREE.Vector2(1, 1) },
    dot_: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      // from: where it starts, and its age. turn: the axis it goes round, and how far. own: colour and brightness.
      // burns: for how many seconds.
      attribute vec4 from, turn, own;
      attribute float burns;
      uniform vec2 picture;
      uniform vec3 moonDir;
      uniform float dot_, night, veil;
      varying float along, across, power;
      varying vec2 life;
      varying vec3 light;
      ${cloudsGLSL}
      vec3 wayAt(float t){
        float a=turn.w*t, c=cos(a);
        return from.xyz*c+cross(turn.xyz,from.xyz)*sin(a)+turn.xyz*dot(turn.xyz,from.xyz)*(1.-c);
      }
      void main(){
        vec3 d=wayAt(position.x), next=wayAt(position.x+.02);
        vec4 at=projectionMatrix*vec4(mat3(viewMatrix)*d,1.), b=projectionMatrix*vec4(mat3(viewMatrix)*next,1.);
        bool shown=own.w>0. && b.w>0. && at.w>0.;
        vec2 way=normalize((b.xy/b.w-at.xy/at.w)*picture+vec2(1e-6,0.));
        along=position.x;
        across=position.y*(2.6+7.*max(0.,own.w-.3))*dot_;
        life=vec2(from.w,burns);
        // The same air, moonlight and clouds lie in front of it as in front of the stars.
        float far;
        float seen=night*veil*smoothstep(0.,.17,d.y)*(1.-smoothstep(.02,.5,cloudsAt(d,3,far).a));
        seen*=1.-.8*pow(max(0.,dot(d,moonDir)),14.);
        light=own.rgb*seen;
        power=own.w;
        at.xy+=vec2(-way.y,way.x)*across/picture*2.*at.w;
        gl_Position=shown?vec4(at.xy,at.w*.9999999,at.w):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float dot_;
      varying float along, across, power;
      varying vec2 life;
      varying vec3 light;
      void main(){
        float since=life.x-along*life.y;
        if(since<0.) discard;
        float needle=pow(smoothstep(0.,.64,along)*(1.-smoothstep(.6,1.,along)),.9);
        // All of it stays lit for a moment and then goes out together. The head is a little brighter.
        float still=since*1.45, kept=.9*exp(-still*still)+.35*exp(-since*13.);
        float r=abs(across)/dot_, tip=smoothstep(0.,.16,life.x/life.y-along);
        // Pointed in front while it flies, too.
        float thin=(.46+needle*(.10+.36*power))*mix(.35,1.,tip);
        float white=max(light.r,max(light.g,light.b));
        // White hot in the middle, its own colour towards both ends and in the thin glow round it.
        vec3 core=mix(light,vec3(white),.72*needle);
        vec3 col=core*2.3*exp(-r*r/(thin*thin));
        col+=light*.13*power*tip*exp(-r/(.8+.8*power));
        float rim=1.-smoothstep(.7,1.,r/(2.6+7.*max(0.,power-.3)));
        gl_FragColor=vec4(col*needle*min(power,1.6)*kept*rim,1.);
      }`,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  scene.add(mesh);

  const flying: (Meteor | undefined)[] = new Array(MANY).fill(undefined);
  const radiant = new THREE.Vector3(),
    a = new THREE.Vector3(),
    way = new THREE.Vector3(),
    aside = new THREE.Vector3();
  const colour = new THREE.Color();
  let theme = SILVER,
    last: string[] | undefined,
    left = USUAL[0],
    showering = false,
    brilliant = Infinity,
    clock = 0;
  const shade = () => theme[Math.floor(chance() * theme.length)];
  /** Lights one up at `a`, to go round `axis` by `angle`. */
  function light(axis: THREE.Vector3, angle: number, hue: string, power: number, lasts: number) {
    const n = flying.findIndex((m) => !m);
    if (n < 0) return;
    from.setXYZW(n, a.x, a.y, a.z, 0);
    turn.setXYZW(n, axis.x, axis.y, axis.z, angle);
    colour.set(hue);
    own.setXYZW(n, colour.r, colour.g, colour.b, power);
    burns.setX(n, lasts);
    turn.needsUpdate = own.needsUpdate = burns.needsUpdate = true;
    flying[n] = { age: 0, lasts };
  }
  /** Its length in radians, and the way it takes from \`a\`. The middle of it lies at \`a\`. */
  function draw(length: number, power: number, lasts: number) {
    aside.crossVectors(a, way).normalize();
    a.applyAxisAngle(aside, -length / 2);
    light(aside, length, shade(), power, lasts);
  }
  /** One of a shower. It flies straight away from the radiant. */
  function fall(bearing: number, half: number, brilliant: boolean) {
    const narrow = Math.sqrt(Math.min(1, half / WIDE)),
      [least, most] = brilliant ? BRILLIANT.far : [0.02, Infinity];
    for (let tries = 0; tries < 12; tries++) {
      pointAt(bearing + (chance() * 2 - 1) * half * (brilliant ? 0.8 : 1.1), between(HEIGHT), a);
      const far = a.angleTo(radiant);
      if (far < least * narrow || far > most) continue;
      const rare = chance() ** 3,
        share = brilliant ? 0.75 + 0.25 * chance() : 0.55 * chance() ** 2 + 0.45 * rare,
        length = THREE.MathUtils.clamp(far * between(REACH, share), LENGTH[0], LENGTH[1] * narrow);
      way.copy(a).multiplyScalar(a.dot(radiant)).sub(radiant).normalize();
      // None dips into the sea.
      if (a.y + (way.y * length) / 2 < LOWEST) continue;
      draw(
        length,
        // A short one is never thick, or it would be a blob.
        (brilliant ? between(BRILLIANT.power) : between(POWER, rare)) * THREE.MathUtils.clamp(length / 0.055, 0.4, 1),
        between(BURNS, Math.min(1, length / 0.15)),
      );
      return;
    }
  }
  /** A single one, on any night. */
  function stray(bearing: number, half: number) {
    const seen = chance() < IN_VIEW,
      lean = chance() * Math.PI;
    pointAt(seen ? bearing + (chance() * 2 - 1) * half * 0.9 : chance() * 2 * Math.PI, 0.15 + 0.2 * chance(), a);
    // Any way but up.
    aside.set(-a.z, 0, a.x).normalize();
    way.crossVectors(aside, a).normalize();
    way
      .multiplyScalar(-Math.sign(way.y) * Math.sin(lean) * 0.8)
      .addScaledVector(aside, Math.cos(lean))
      .normalize();
    draw(
      between(ALONE) * Math.sqrt(Math.min(1, half / WIDE)),
      between(ALONE_POWER, chance() ** 2),
      between(BURNS, 0.3 + 0.5 * chance()),
    );
  }

  return {
    /** The mirror of the sea draws the town alone. */
    show(on: boolean) {
      mesh.visible = on && flying.some(Boolean);
    },
    /** `shower` is 0 on most nights. `half` is half the width of the sky in view, in radians. */
    update(dt: number, night: number, shower: number, bearing: number, half: number, size: THREE.Vector2) {
      uniforms.picture.value.copy(size);
      uniforms.dot_.value = Math.max(1, size.y / 900);
      flying.forEach((meteor, n) => {
        if (!meteor) return;
        from.setW(n, (meteor.age += dt));
        if (meteor.age < meteor.lasts + FADES) return;
        flying[n] = undefined;
        own.setW(n, 0);
        own.needsUpdate = true;
      });
      if (shower > 0 !== showering) {
        showering = shower > 0;
        // Never the same colour twice running.
        const others = THEMES.filter((one) => one !== last);
        theme = showering ? (last = others[Math.floor(chance() * others.length)]) : SILVER;
        // The radiant keeps its place among the stars all night.
        pointAt(bearing + (chance() * 2 - 1) * RADIANT.aside * half, between(RADIANT.up), radiant);
        brilliant = showering ? between(BRILLIANT.every) / 3 : Infinity;
        left = showering ? 0 : between(USUAL);
      }
      clock += dt;
      left -= dt;
      if (night > 0.8 && dt > 0) {
        if ((brilliant -= dt) <= 0) {
          fall(bearing, half, true);
          brilliant = between(BRILLIANT.every);
        }
        // Thick and thin by turns, never evenly.
        const wave = 0.5 + 0.3 * Math.sin((clock / WAVE) * 2 * Math.PI) + 0.2 * Math.sin((clock / WAVE) * 14.7),
          rate = between(SHOWER, wave) * Math.max(0.05, shower) * Math.min(1.3, (half / WIDE) ** 0.6);
        while (left <= 0) {
          if (showering) fall(bearing, half, false);
          else stray(bearing, half);
          left += showering ? -Math.log(1 - chance()) / rate : between(USUAL);
        }
      }
      from.needsUpdate = true;
      // Only as many are drawn as there are.
      shape.instanceCount = flying.findLastIndex(Boolean) + 1;
      mesh.visible = flying.some(Boolean);
    },
  };
}
