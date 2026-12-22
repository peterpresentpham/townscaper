import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** The sun may be this far outside the picture, in half screens, before its shafts have faded. */
const OUTSIDE = 1.7;
/** Rays are blurry: a quarter of the resolution will do. */
const SHRINK = 4;

export interface Sunlight {
  direction: THREE.Vector3;
  /** 0 without any direct sun. */
  power: number;
  dusk: number;
}

/** Light that streams past roofs and towers when the camera looks towards the sun. */
export function createSunShafts(
  renderer: THREE.WebGLRenderer,
  camera: THREE.PerspectiveCamera,
  scene: THREE.WebGLRenderTarget,
) {
  const [one, two] = [0, 1].map(
    () => new THREE.WebGLRenderTarget(1, 1, { type: scene.texture.type, depthBuffer: false }),
  );
  const uniforms = {
    source: { value: scene.texture },
    depthMap: { value: scene.depthTexture },
    sun: { value: new THREE.Vector2() },
    aspect: { value: 1 },
    /** 0 picks out the bright sky, the others smear it away from the sun in ever longer strokes. */
    stage: { value: 0 },
  };
  const quad = new FullScreenQuad(
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec2 at; void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
      fragmentShader: `
        varying vec2 at;
        uniform sampler2D source, depthMap;
        uniform vec2 sun;
        uniform float aspect;
        uniform int stage;
        void main(){
          vec2 way=sun-at;
          if(stage==0){
            float open=step(.999999,texture2D(depthMap,at).r);
            vec3 c=texture2D(source,at).rgb;
            float light=dot(c,vec3(.3,.5,.2));
            if(isnan(light)||isinf(light)) light=0.;
            float near=length(way*vec2(aspect,1.));
            gl_FragColor=vec4(vec3(open*min(4.,max(0.,light-.85))*exp(-near*2.2)),1.);
            return;
          }
          float reach=stage==1?.10:.85, sum=0., all=0.;
          for(int i=0;i<14;i++){
            float k=float(i)/14., w=1.-.6*k;
            vec2 p=at+way*k*reach;
            // Past the border of the picture, go on with what was seen there.
            sum+=w*texture2D(source,clamp(p,.004,.996)).r;
            all+=w;
          }
          gl_FragColor=vec4(vec3(sum/all),1.);
        }`,
    }),
  );
  const point = new THREE.Vector3(),
    colour = new THREE.Color();
  return {
    texture: one.texture,
    /** Gives the colour to add the shafts in, black when there are none. */
    render(light: Sunlight) {
      colour.setRGB(0, 0, 0);
      point.copy(light.direction).transformDirection(camera.matrixWorldInverse);
      if (light.power < 0.01 || point.z > -0.05) return colour;
      point.applyMatrix4(camera.projectionMatrix);
      const off = Math.max(Math.abs(point.x), Math.abs(point.y));
      const power = light.power * (1 - THREE.MathUtils.smoothstep(off, 0.9, OUTSIDE));
      if (power < 0.01) return colour;
      const width = Math.max(1, Math.ceil(scene.width / SHRINK)),
        height = Math.max(1, Math.ceil(scene.height / SHRINK));
      one.setSize(width, height);
      two.setSize(width, height);
      uniforms.sun.value.set(0.5 + 0.5 * point.x, 0.5 + 0.5 * point.y);
      uniforms.aspect.value = width / height;
      const steps = [
        [scene, one],
        [one, two],
        [two, one],
      ];
      steps.forEach(([from, to], stage) => {
        uniforms.source.value = from.texture;
        uniforms.stage.value = stage;
        renderer.setRenderTarget(to);
        quad.render(renderer);
      });
      return colour.setRGB(1, 0.86 - 0.3 * light.dusk, 0.64 - 0.42 * light.dusk).multiplyScalar(0.62 * power);
    },
  };
}
