import * as THREE from 'three';
import { hash } from '../core/grid';
import { bounced } from '../render/bounce/shader';
import { weathered } from '../render/surfaces';
import { thriftyLight } from '../render/thriftyLight';
import { gustGLSL, wind } from './wind';
import { windowBox } from './plants/flowers';
import { POT_KINDS, pot } from './plants/pots';
import { Sprout } from './plants/sprout';
import { TREE_KINDS, tree } from './plants/trees';

/** `flowers` fill a window box, a `tree` brings its own flower bed, a `pot` plant grows from the rim. */
export type Plant = 'flowers' | 'tree' | 'pot';

/** `kinds` counts the species times the different plants of each. */
const PLANTS: Record<
  Plant,
  {
    kinds: number;
    grow: (s: Sprout, kind: number) => void;
    size: number;
    /** Width on screen, in pixels, where the fine version comes in and where it goes. */
    close: number;
    far: number;
  }
> = {
  flowers: { kinds: 40, grow: windowBox, size: 0.84, close: 78, far: 61 },
  tree: { kinds: 3 * TREE_KINDS, grow: tree, size: 2.4, close: 200, far: 160 },
  pot: { kinds: 2 * POT_KINDS, grow: pot, size: 1.1, close: 95, far: 75 },
};

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
// Outlines and small shadows darken fine leaves, so they start out brighter than their paint.
material.color.setRGB(1.38, 1.36, 1.28);
material.forceSinglePass = true;
material.onBeforeCompile = (shader) => {
  weathered(shader);
  shader.uniforms.wind = wind;
  shader.vertexShader =
    'uniform vec4 wind; varying vec3 spot;\n' +
    gustGLSL +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      // Leaves flutter more the higher they grow.
      vec3 place=(modelMatrix*vec4(position,1.)).xyz;
      float high=smoothstep(.1,2.2,position.y), gust=gustAt(place.xz), breeze=wind.w;
      float flutter=(.004+.011*smoothstep(.3,2.2,position.y))*(.7+1.5*wind.z);
      transformed+=flutter*vec3(sin(2.3*breeze+7.*place.x+3.*place.y),.6*sin(2.9*breeze+6.*place.z),sin(1.9*breeze+8.*place.z+2.*place.y));
      // The plant bends downwind and springs back between gusts. Its foot stays where it is.
      vec3 downwind=normalize(vec3(wind.x,0.,wind.y)*mat3(modelMatrix));
      transformed+=downwind*high*high*wind.z*(.03+.20*gust+.03*sin(2.1*breeze+place.x+.7*place.z));
      spot=place;`,
    );
  shader.fragmentShader = shader.fragmentShader
    // A leaf is lit by the way its branch faces, whichever side of it is seen.
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);')
    .replace(
      '#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS > 0
        // Sun behind a leaf or a petal shines through it. "directLight" still holds the sun with its shadow.
        float through=saturate(.25-.75*dot(normal,directLight.direction))+.8*pow(saturate(-dot(normalize(vViewPosition),directLight.direction)),4.)*(.6+.8*dot(vColor.rgb,vec3(.333)));
        reflectedLight.directDiffuse+=.13*through*directLight.color*diffuseColor.rgb*vec3(1.1,1.12,.55);
      #endif`,
    );
  shader.fragmentShader = 'varying vec3 spot;\n' + thriftyLight(shader.fragmentShader);
  bounced(shader, 'spot');
};

// Every shape is grown once and shared by all plants of its kind.
const grown = new Map<string, THREE.BufferGeometry>();
function shape(type: Plant, kind: number, near: boolean) {
  const key = `${type}/${kind}/${near}`;
  let g = grown.get(key);
  if (!g) {
    const s = new Sprout(kind * 17 + type.length, near);
    PLANTS[type].grow(s, kind);
    grown.set(key, (g = s.build()));
  }
  return g;
}

export class Foliage extends THREE.Mesh {
  private readonly kind: number;
  /** `spot` tells plants apart. The same spot always grows the same plant, unless `wanted` asks for one kind. */
  constructor(
    private readonly plant: Plant,
    spot: number[],
    wanted?: number,
  ) {
    const kind = wanted ?? Math.floor(hash(...spot, 301) * PLANTS[plant].kinds);
    super(shape(plant, kind, false), material);
    this.kind = kind;
    this.castShadow = true;
    this.receiveShadow = true;
  }
  updateDetail(camera: THREE.PerspectiveCamera, height: number) {
    const { size, close, far } = PLANTS[this.plant];
    const distance = this.position.distanceTo(camera.position);
    const diameter = (size * height * camera.projectionMatrix.elements[5]) / (2 * Math.max(0.1, distance));
    const last = this.geometry;
    if (diameter > close) this.geometry = shape(this.plant, this.kind, true);
    if (diameter < far) this.geometry = shape(this.plant, this.kind, false);
    return this.geometry !== last;
  }
}
