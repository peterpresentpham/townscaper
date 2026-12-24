import * as THREE from 'three';
import type { Surroundings } from '../render/surfaces';
import { hazeGLSL, passing } from './passing';

/** Height on screen of one unit, as a share of half the screen, from which shadows gather and are fullest. */
const CLOSE = { from: 0.06, to: 0.4 };
/** How much a shadow hides from afar and at the feet, and how much lamplight falls on it, behind the panes and out in the open. */
const INDOORS = { far: 0.3, feet: 0.3, lamps: 1 },
  OUTDOORS = { far: 0.8, feet: 0.85, lamps: 0.12 };

/**
 * Travellers made of shadow: hazy from afar, clearer the closer one looks. They have no face.
 * `depth` is drawn first, so that arms and coat make one even shadow instead of darkening each other.
 */
export function ghostPaint(around: Surroundings, town: THREE.Material, outdoors = false) {
  const { far, feet, lamps } = outdoors ? OUTDOORS : INDOORS;
  const own = {
    seconds: { value: 0 },
    /** How much of them is there at all, from 0 to 1. */
    there: { value: 0 },
    /** For those who walk: x is where they are in their stride, in radians, y is 0 at rest and 1 at full pace. */
    gait: { value: new THREE.Vector2() },
  };
  const uniforms = { ...own, lens: passing.lens, noise: around.noise, lamplight: town.userData.lamplight };
  const vertexShader = `
    invariant gl_Position;
    uniform float seconds, lens;
    uniform vec2 gait;
    attribute vec3 shade;
    attribute vec2 life;
    varying vec3 world, out_, tone;
    varying vec2 alive;
    varying float near;
    void main(){
      tone=shade;
      alive=life;
      vec3 p=position;
      // They breathe, and sway a little with the train.
      float high=max(0.,life.y+.1);
      p.xz+=high*high*vec2(.030*sin(seconds*.9+life.x),.022*sin(seconds*.7+life.x*2.3));
      p+=normal*.0035*sin(seconds*1.5+life.x*3.)*smoothstep(.15,.4,life.y)*(1.-smoothstep(.5,.6,life.y));
      if(gait.y>0.){
        // Below the hem one leg goes forward while the other goes back.
        float leg=gait.y*smoothstep(-.46,-.86,position.y), side=position.x>0.?1.:-1.;
        p.z+=side*sin(gait.x)*.19*leg;
        p.y+=max(0.,side*cos(gait.x))*.055*leg+gait.y*.014*abs(cos(gait.x));
        p.x+=.018*sin(gait.x)*gait.y;
      }
      world=(modelMatrix*vec4(p,1.)).xyz;
      out_=mat3(modelMatrix)*normal;
      vec4 eye=viewMatrix*vec4(world,1.);
      near=smoothstep(${CLOSE.from.toFixed(2)},${CLOSE.to.toFixed(2)},lens/max(.1,-eye.z));
      gl_Position=projectionMatrix*eye;
    }`;
  const depth = new THREE.ShaderMaterial({
    transparent: true,
    colorWrite: false,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader,
    fragmentShader: 'uniform float there; void main(){ if(there<.01) discard; gl_FragColor=vec4(0.); }',
  });
  const shadow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms,
    // Leaves nothing in alpha: the finish then draws no ink lines round a shadow.
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.ZeroFactor,
    vertexShader,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D noise;
      uniform float lamplight, seconds, there;
      varying vec3 world, out_, tone;
      varying vec2 alive;
      varying float near;
      ${hazeGLSL}
      void main(){
        vec3 view=normalize(world-cameraPosition), n=normalize(out_);
        float facing=dot(n,-view);
        if(facing<0.){ n=-n; facing=-facing; }
        // Folds, collars and bags come out of the dark from close by, in the light of the sky or of the lamps above.
        float above=.5+.5*n.y, rim=pow(1.-facing,3.);
        vec3 lit=tone*(.35+1.15*above*above)+vec3(1.,.62,.30)*lamplight*${lamps.toFixed(2)}*(.030*above*above+.035*rim*above)
          +vec3(.030,.040,.062)*rim*(1.-.6*min(1.,lamplight));
        vec3 col=mix(vec3(.010,.013,.026),lit*${outdoors ? '(1.-.5*min(1.,lamplight))' : '1.'},near);
        // Dense at heart, thin at the edge, with smoke drifting through.
        float smoke=texture(noise,vec3(world.xy*.42,world.z*.42+seconds*.03+alive.x)).r;
        float wisp=texture(noise,vec3(world.x*1.7,world.y*1.7-seconds*.09,world.z*1.7+alive.x)).g;
        float edge=smoothstep(.02,mix(.55,.34,near),facing+.30*(wisp-.5));
        // They fade towards the floor.
        float low=mix(${feet.toFixed(2)},1.,smoothstep(-.80,-.12,alive.y+.30*(wisp-.5)));
        float a=mix(${far.toFixed(2)},1.,near)*mix(.42,1.,edge)*low*(.80+.40*smoke);
        gl_FragColor=vec4(col,min(a,.94)*there*(1.-hazeAt(world)));
      }`,
  });
  /** The sea takes alpha for how much there is to mirror, so there a shadow must not wipe it out. */
  const mirror = (on: boolean) => {
    shadow.blendSrcAlpha = on ? THREE.OneFactor : THREE.ZeroFactor;
    shadow.blendDstAlpha = on ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor;
  };
  return { depth, shadow, mirror, ...own };
}
export type GhostPaint = ReturnType<typeof ghostPaint>;
