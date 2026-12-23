import * as THREE from 'three';
import { waterline } from '../environment/sea';
import type { Surroundings } from '../render/surfaces';
import { hazeGLSL } from './paint';
import { Y } from './style';

/** Height on screen of one unit, as a share of half the screen, from which shadows gather and are fullest. */
const CLOSE = { from: 0.06, to: 0.4 };
/** How much a shadow hides, seen from afar and from close by. */
const DENSITY = { far: 0.3, near: 0.98 };

/**
 * Travellers made of shadow: hazy from afar, clearer the closer one looks.
 * `depth` is drawn first, so that arms and coat make one even shadow instead of darkening each other.
 */
export function ghostPaint(around: Surroundings, town: THREE.Material) {
  const uniforms = { noise: around.noise, lamplight: town.userData.lamplight, seconds: { value: 0 } };
  const vertexShader = `
    invariant gl_Position;
    varying vec3 world, out_, shade, local;
    varying float near;
    void main(){
      local=position;
      shade=color;
      world=(modelMatrix*vec4(position,1.)).xyz;
      out_=mat3(modelMatrix)*normal;
      vec4 eye=viewMatrix*vec4(world,1.);
      near=smoothstep(${CLOSE.from.toFixed(2)},${CLOSE.to.toFixed(2)},projectionMatrix[1][1]/max(.1,-eye.z));
      gl_Position=projectionMatrix*eye;
    }`;
  const depth = new THREE.ShaderMaterial({
    transparent: true,
    colorWrite: false,
    vertexColors: true,
    vertexShader,
    fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }',
  });
  const shadow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexColors: true,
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
      uniform float lamplight, seconds;
      varying vec3 world, out_, shade, local;
      varying float near;
      ${hazeGLSL}
      void main(){
        vec3 n=normalize(out_), view=normalize(world-cameraPosition);
        // From afar one flat shadow. Folds, bands and collars come out from close by.
        vec3 col=mix(vec3(.010,.013,.026),shade*(.75+.55*n.y)+vec3(1.,.62,.30)*lamplight*.016*max(0.,n.y),near);
        float soft=mix(.5,1.,smoothstep(.03,.45,abs(dot(n,view))));
        float drift=texture(noise,vec3(local.xy*.35,local.z*.35+seconds*.035)).r;
        // Shadows thin out towards the floor.
        float low=mix(.45,1.,smoothstep(${(waterline - 0.2 + Y.floor).toFixed(3)},${(waterline - 0.2 + Y.sill).toFixed(3)},local.y));
        float a=mix(${DENSITY.far.toFixed(2)},${DENSITY.near.toFixed(2)},near)*soft*low*(.74+.52*drift);
        gl_FragColor=vec4(col,min(a,.9)*(1.-hazeAt(world)));
      }`,
  });
  return { depth, shadow, seconds: uniforms.seconds };
}
