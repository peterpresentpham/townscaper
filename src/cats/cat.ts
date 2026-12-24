import * as THREE from 'three';
import { bounced } from '../render/bounce/shader';
import { thriftyLight } from '../render/thriftyLight';
import { loadCats, type Way } from './sculpted';

/** How one cat holds itself. Angles are in radians. */
export interface Pose {
  way: Way;
  headYaw: number;
  headPitch: number;
  /** Where it is in its step, and how long the step is: 0 while it stands. */
  gait: number;
  stride: number;
  /** Slow clock for its breath and its tail. */
  clock: number;
  /** 0 not there, 1 there. */
  shown: number;
}
interface Coat {
  fur: string;
  stripes: string;
  /** Share of the fur in a second colour, and that colour. */
  patches: [share: number, colour: string];
  /** How much of it is white at the chest, the muzzle and the paws. */
  white: number;
  eyes: string;
}
export const COATS: Coat[] = [
  // Ginger tabby.
  { fur: '#e0914a', stripes: '#b05f26', patches: [0, '#e0914a'], white: 1, eyes: '#c9a43a' },
  // Black with white socks.
  { fur: '#34333b', stripes: '#2b2a31', patches: [0, '#34333b'], white: 1, eyes: '#b9c94c' },
  // Grey tabby.
  { fur: '#979ba3', stripes: '#565a64', patches: [0, '#979ba3'], white: 0.35, eyes: '#8fae5a' },
  // Calico.
  { fur: '#f3ecdf', stripes: '#f3ecdf', patches: [0.55, '#d9853f'], white: 1, eyes: '#7fa6b8' },
];
/** The second patch colour of a calico. */
const DARK_PATCH = '#3b3638';
const NOSE = '#d98a86',
  EAR = '#d9a49c';
/** Where the head turns, for every way in the order of `Way`. */
const NECKS = [
  [-0.03, 0.05, 0.075],
  [0, 0.135, 0.1],
  [0, 0.235, 0.04],
  [0, 0.228, 0.155],
];
/** How much the tail moves, asleep and awake. */
const LIVELY = [0, 0.12, 0.3, 1];
/** Top of the legs. */
const HIP = { up: 0.15, fore: 0.085, hind: -0.12 };
/** How far a leg swings at a full step. */
const SWING = 0.36;
/** Units it moves on in one round of its four legs, so that the soles do not slide. */
export const PACE = 4 * HIP.up * Math.sin(SWING);
/** Wider than this on screen, in pixels, a cat is drawn with every whisker of fur. */
const CLOSE = 60;

const vec = (list: number[]) => `vec3(${list.map((n) => n.toFixed(4)).join()})`;
const skeleton = `
  attribute vec4 part, fur, mood, life;
  uniform vec3 neck;
  uniform float lively;
  uniform vec3 coats[${COATS.length * 3}];
  uniform vec3 eyes[${COATS.length}];
  uniform vec2 marks[${COATS.length}];
  varying vec3 spot;
  varying float shown;
  mat3 aboutX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,s, 0.,-s,c); }
  mat3 aboutY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,-s, 0.,1.,0., s,0.,c); }
  // mood: coat, head to the side, head down, step. life: length of the step, clock, shown.
  void perform(inout vec3 p, inout vec3 n){
    float w=part.y, breath=sin(1.7*life.y);
    if(part.x<.5) p+=n*.0022*breath*(1.-life.x);
    else if(part.x<1.5){
      mat3 turn=aboutY(w*mood.y)*aboutX(w*mood.z);
      p=neck+turn*(p-neck);
      n=turn*n;
      p.y+=w*(.0016*breath*(1.-life.x)+.004*life.x*sin(2.*mood.w));
    }else if(part.x<2.5){
      // The tip has a life of its own.
      float sway=sin(.9*life.y-2.6*w)*.7+.3*sin(2.3*life.y-4.*w);
      p.x+=w*w*(.028+.03*life.x)*sway*lively;
      p.z+=.02*w*w*w*sway*lively;
    }else{
      float leg=part.x-3., hind=step(1.5,leg), right=mod(leg+.5,2.)<1.?0.:1.;
      // One foot after the other: left hind, left front, right hind, right front.
      float turn=mood.w+6.2832*(.5*right+.25*(1.-hind));
      vec3 hip=vec3(p.x,${HIP.up.toFixed(3)},mix(${HIP.fore.toFixed(3)},${HIP.hind.toFixed(3)},hind));
      mat3 swing=aboutX(-${SWING.toFixed(2)}*life.x*w*sin(turn));
      p=hip+swing*(p-hip);
      n=swing*n;
      p.y+=.022*w*life.x*max(0.,cos(turn));
    }
  }
`;
const painting = `
  int coat=int(mood.x+.5);
  float zone=part.z;
  vec3 c=coats[coat*3];
  vec2 mark=marks[coat];
  c=mix(c,coats[coat*3+1],fur.y);
  if(mark.x>0.){
    c=mix(c,coats[coat*3+2],smoothstep(1.-mark.x,1.04-mark.x,fur.z));
    c=mix(c,${vec(new THREE.Color(DARK_PATCH).toArray())},smoothstep(.70,.74,1.-fur.z));
  }
  c=mix(c,vec3(.90,.87,.81),mark.y*fur.x);
  if(zone>3.5) c=vec3(.02,.018,.02);
  else if(zone>2.5) c=eyes[coat]*1.25;
  else if(zone>1.5) c=${vec(new THREE.Color(NOSE).toArray())};
  else if(zone>.5) c=${vec(new THREE.Color(EAR).toArray())};
  vColor.rgb=c*part.w;
`;

function catMaterial(way: Way) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      neck: { value: new THREE.Vector3(...NECKS[way]) },
      lively: { value: LIVELY[way] },
      coats: { value: COATS.flatMap((c) => [c.fur, c.stripes, c.patches[1]].map((hex) => new THREE.Color(hex))) },
      eyes: { value: COATS.map((c) => new THREE.Color(c.eyes)) },
      marks: { value: COATS.map((c) => new THREE.Vector2(c.patches[0], c.white)) },
    });
    shader.vertexShader =
      skeleton +
      shader.vertexShader
        .replace('#include <color_vertex>', 'vColor=vec4(1.);' + painting)
        .replace(
          '#include <beginnormal_vertex>',
          '#include <beginnormal_vertex>\n vec3 posed=position; perform(posed,objectNormal);',
        )
        .replace(
          '#include <begin_vertex>',
          'vec3 transformed=posed; shown=life.z; spot=(modelMatrix*instanceMatrix*vec4(posed,1.)).xyz;',
        );
    shader.fragmentShader =
      'varying vec3 spot; varying float shown;\n' +
      thriftyLight(shader.fragmentShader).replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // It comes and goes in fine grains.
        if(shown<.999 && fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))>shown) discard;`,
      );
    bounced(shader, 'spot');
  };
  // Every way has a neck of its own, but the same code.
  material.customProgramCacheKey = () => 'cat';
  return material;
}

function batch(scene: THREE.Scene, count: number, geometry: THREE.BufferGeometry, material: THREE.Material) {
  const attribute = (name: string) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const mood = attribute('mood'),
    life = attribute('life'),
    mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  scene.add(mesh);
  let used = 0;
  return {
    add(matrix: THREE.Matrix4, coat: number, p: Pose) {
      mesh.setMatrixAt(used, matrix);
      mood.setXYZW(used, coat, p.headYaw, p.headPitch, p.gait);
      life.setXYZW(used, p.stride, p.clock, p.shown, 0);
      used++;
    },
    flush() {
      mesh.visible = used > 0;
      mesh.count = used;
      if (used) for (const a of [mesh.instanceMatrix, mood, life]) a.needsUpdate = true;
      used = 0;
    },
  };
}

/** Draws up to `count` cats, those that hold themselves alike in one draw call. */
export function createCatBatches(scene: THREE.Scene, count: number, onReady: () => void) {
  let ready: Record<'near' | 'far', ReturnType<typeof batch>>[] | undefined;
  void loadCats().then((shapes) => {
    ready = shapes.map(({ near, far }, way) => {
      const material = catMaterial(way);
      return { near: batch(scene, count, near, material), far: batch(scene, count, far, material) };
    });
    onReady();
  });
  const at = new THREE.Matrix4(),
    turned = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    size = new THREE.Vector3();
  return {
    add(place: THREE.Vector3, turn: number, scale: number, coat: number, pose: Pose, camera: THREE.PerspectiveCamera) {
      if (!ready || pose.shown <= 0.01) return;
      at.compose(place, turned.setFromAxisAngle(up, turn), size.setScalar(scale));
      const pixels =
        (innerHeight * camera.projectionMatrix.elements[5] * 0.2) / Math.max(0.1, place.distanceTo(camera.position));
      ready[pose.way][pixels > CLOSE ? 'near' : 'far'].add(at, coat, pose);
    },
    flush() {
      for (const way of ready ?? []) {
        way.near.flush();
        way.far.flush();
      }
    },
  };
}
