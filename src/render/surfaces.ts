import * as THREE from 'three';
import { wind } from '../environment/wind';
import { bounced } from './bounce/shader';
import { flatShadow } from './flatShadow';
import { surfaceFragment, surfaceVertex } from './surfaceShader';
import { thriftyLight } from './thriftyLight';

export enum Surface {
  Plain,
  Lime,
  Tile,
  Stone,
  Paving,
  Leaf,
  Glass,
  LitGlass,
  Gloss,
  /** Hangs from its upper edge and moves in the wind. */
  Cloth,
  /** Inside of a carriage: in the shade by day, lit by its lamps after dark. */
  Indoor = 0.2,
  /** A lamp or a lens that shines by itself. */
  Lamp = 0.4,
}
/** Painted iron, doors and shutters shine a little. They are known by their colour. */
const GLOSSY = new Set(
  ['284361', '34465a', '596579', '245862', '397769', '285962', '468779', '214858', '538c89', '356775'].map(
    (c) => '#' + c,
  ),
);
export const finishOf = (color: string, surface: Surface) =>
  surface === Surface.Plain && GLOSSY.has(color) ? Surface.Gloss : surface;

/** Rain and snow on every outdoor surface, from 0 to 1. Shared by the town and its plants. */
export const coating = { wet: { value: 0 }, frost: { value: 0 }, rain: { value: 0 } };
/** Goes after the normal is known. `kept` is the share of the surface that weather can reach. */
const coat = (kept: string) => `
  if(wet+frost>0.){
    float upward=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
    float open=${kept};
    diffuseColor.rgb*=1.-.3*wet*open*(.55+.45*smoothstep(0.,.8,upward));
    roughnessFactor=mix(roughnessFactor,.42,.8*wet*open*smoothstep(.2,.9,upward));
    float settled=open*smoothstep(1.-1.05*frost,1.35-.95*frost,upward);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.86,.93),.94*settled);
    roughnessFactor=mix(roughnessFactor,.9,settled);
  }`;
export function weathered(shader: THREE.WebGLProgramParametersWithUniforms, kept = '1.') {
  shader.uniforms.wet = coating.wet;
  shader.uniforms.frost = coating.frost;
  shader.fragmentShader =
    'uniform float wet, frost;\n' +
    shader.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + coat(kept));
}

/** What the town can see around it. Without `air`, glass does without reflections. */
export interface Surroundings {
  noise: THREE.IUniform;
  air?: Record<string, THREE.IUniform>;
}

// Keep one draw call per solid batch. Each triangle carries its own local pattern coordinates.
export function surfaceMaterial(around?: Surroundings) {
  const solid = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.94,
    side: THREE.DoubleSide,
  });
  solid.userData.lamplight = { value: 0 };
  solid.userData.awake = { value: 0.6 };
  if (around?.air) solid.defines = { ...solid.defines, OPEN_AIR: '' };
  solid.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, around?.air, {
      noise: around?.noise,
      lamplight: solid.userData.lamplight,
      wind,
      awake: solid.userData.awake,
    });
    shader.vertexShader = surfaceVertex(shader.vertexShader);
    shader.fragmentShader = surfaceFragment(flatShadow(thriftyLight(shader.fragmentShader)));
    bounced(shader, 'spot');
    weathered(shader, '(1.-step(5.5,detail.z)*step(detail.z,7.5))*(1.-step(.1,detail.z)*step(detail.z,.5))');
  };
  return solid;
}
