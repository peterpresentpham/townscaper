import * as THREE from 'three';

/** Something that stands on the ground: where, how far it reaches to its sides, and which way it is turned. */
export interface Footprint {
  spot: THREE.Vector3;
  wide: number;
  deep: number;
  turn: number;
}
/** Room for the things of a full map, and for the birds after them. */
const THINGS = 4000,
  BIRDS = 32;
/** The shade reaches this far past the thing itself. */
const RIM = 0.16;
/** Lies this far over the ground, clear of it at any distance. */
const LIFT = 0.012;

/**
 * Soft shade where things touch the ground, in one draw call. Birds that have landed are in it as well, so the
 * shadow map of the whole town need not be drawn again for them.
 */
export function createContacts(scene: THREE.Scene) {
  const strength = { value: 1 };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    // Darkens what is there. The alpha of the picture, for the ink lines, stays.
    blending: THREE.CustomBlending,
    blendSrc: THREE.ZeroFactor,
    blendDst: THREE.SrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    uniforms: { strength },
    vertexShader: `
      varying vec2 at, half_;
      void main(){
        half_=.5*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
        at=position.xz*2.*half_;
        gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform float strength;
      varying vec2 at, half_;
      void main(){
        // Distance to the outline of a box with round corners.
        vec2 inner=max(half_-${(2 * RIM).toFixed(2)},0.), over=max(abs(at)-inner,0.);
        float rim=min(${(2 * RIM).toFixed(2)},min(half_.x,half_.y));
        float a=1.-smoothstep(0.,1.,length(over)/rim);
        gl_FragColor=vec4(mix(vec3(1.),vec3(.44,.42,.52),a*strength),1.);
      }`,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, THINGS + BIRDS);
  mesh.count = 0;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const at = new THREE.Matrix4(),
    turned = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    place = new THREE.Vector3(),
    size = new THREE.Vector3();
  let things = 0;
  const put = (n: number, { spot, wide, deep, turn }: Footprint) => {
    place.copy(spot).setY(spot.y + LIFT);
    size.set(wide + 2 * RIM, 1, deep + 2 * RIM);
    mesh.setMatrixAt(n, at.compose(place, turned.setFromAxisAngle(up, turn), size));
  };
  return {
    layout(footprints: Footprint[]) {
      things = Math.min(THINGS, footprints.length);
      for (let n = 0; n < things; n++) put(n, footprints[n]);
      mesh.count = things;
      mesh.instanceMatrix.needsUpdate = true;
    },
    /** Call every frame with the birds that sit still on something. */
    birds(landed: Footprint[]) {
      const many = Math.min(BIRDS, landed.length);
      if (!many && mesh.count === things) return;
      for (let n = 0; n < many; n++) put(things + n, landed[n]);
      mesh.count = things + many;
      mesh.instanceMatrix.needsUpdate = true;
    },
    show(on: boolean) {
      mesh.visible = on && mesh.count > 0;
    },
  };
}
