import * as THREE from 'three';
import { rng } from '../render/kit';

const DROPS = 2600;

/** Rain and snow in one draw call each. The box of drops follows the view and grows with its distance. */
export function createPrecipitation(scene: THREE.Scene) {
  const random = rng(4471);
  const seeds = new Float32Array(DROPS * 4).map(() => random());
  const corners = new THREE.PlaneGeometry(1, 1);

  function layer(snow: boolean) {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = corners.index;
    geometry.setAttribute('position', corners.attributes.position);
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
    const uniforms = {
      focus: { value: new THREE.Vector3() },
      size: { value: 1 },
      seconds: { value: 0 },
      pixel: { value: new THREE.Vector2() },
      dim: { value: 1 },
    };
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms,
      defines: snow ? { SNOW: 1 } : {},
      vertexShader: `
        attribute vec4 seed;
        uniform vec3 focus;
        uniform float size, seconds;
        uniform vec2 pixel;
        varying vec2 at;
        varying float fade;
        void main(){
          at=position.xy*2.;
          #ifdef SNOW
            vec3 fall=vec3(.035,-.085-.05*seed.w,.02);
          #else
            vec3 fall=vec3(.16,-1.25-.35*seed.w,.06);
          #endif
          // Wrap in world space, so the drops stay put while the view moves.
          vec3 p=mod(seed.xyz*size+fall*size*seconds-focus,size)-.5*size;
          #ifdef SNOW
            p.xz+=.012*size*sin(vec2(1.3,1.7)*seconds+seed.xy*40.);
          #endif
          fade=1.-smoothstep(.36,.5,max(abs(p.x),max(abs(p.y),abs(p.z)))/size);
          p+=focus;
          #ifdef SNOW
            gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
            gl_Position.xy+=at*pixel*(1.3+2.4*seed.w)*gl_Position.w;
          #else
            vec4 head=projectionMatrix*viewMatrix*vec4(p,1.);
            vec4 tail=projectionMatrix*viewMatrix*vec4(p-normalize(fall)*size*(.018+.016*seed.w),1.);
            vec2 along=normalize((tail.xy/tail.w-head.xy/head.w)/pixel+vec2(0.,1e-4));
            gl_Position=mix(head,tail,position.y+.5);
            gl_Position.xy+=vec2(-along.y,along.x)*at.x*.75*pixel*gl_Position.w;
          #endif
        }`,
      fragmentShader: `
        uniform float dim;
        varying vec2 at;
        varying float fade;
        void main(){
          #ifdef SNOW
            float a=(1.-smoothstep(.45,1.,length(at)))*.92;
            gl_FragColor=vec4(vec3(1.05,1.1,1.16)*dim,a*fade);
          #else
            float a=.34*(1.-at.x*at.x)*(1.-.75*abs(at.y));
            gl_FragColor=vec4(vec3(.78,.9,.98)*dim,a*fade);
          #endif
        }`,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.renderOrder = 200;
    scene.add(mesh);
    return { mesh, geometry, uniforms };
  }
  const rain = layer(false),
    snow = layer(true);
  const levels = { rain: 0, snow: 0 };

  return {
    /** `distance` is how far the camera is from what the player looks at. */
    update(
      amount: { rain: number; snow: number },
      seconds: number,
      focus: THREE.Vector3,
      distance: number,
      aspect: number,
      buffer: THREE.Vector2,
      night: number,
    ) {
      levels.rain = amount.rain;
      levels.snow = amount.snow;
      for (const [part, level] of [
        [rain, amount.rain],
        [snow, amount.snow],
      ] as const) {
        part.geometry.instanceCount = Math.round(DROPS * level);
        const u = part.uniforms;
        u.focus.value.copy(focus);
        u.size.value = Math.max(6, distance * Math.max(0.6, 0.46 * aspect));
        u.seconds.value = seconds;
        // Clip space is two units wide. Keep streaks equally wide on dense screens.
        u.pixel.value.set(2 / buffer.x, 2 / buffer.y).multiplyScalar(Math.max(1, buffer.y / 900));
        u.dim.value = 1 - 0.72 * night;
      }
    },
    /** Drops are left out of the mirror in the sea. */
    show(on: boolean) {
      rain.mesh.visible = on && levels.rain > 0.004;
      snow.mesh.visible = on && levels.snow > 0.004;
    },
  };
}
