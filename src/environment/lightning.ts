import * as THREE from 'three';
import { FLASH_LASTS, flashLight, growFlash, MOST_PIECES, type Flash } from './lightningShape';

/** Half the width of the sky in view on a wide screen, in radians. A narrow one shows shorter veins. */
const WIDE = 0.36;
/** How far from the middle of the view it lights up, as a share of the way to the edge: beside the town. */
const ASIDE: [number, number] = [0.25, 0.75];
/** Height of the middle of the veins above the horizon, in radians. */
const VEINS_UP: [number, number] = [0.17, 0.25];
/** Half the width of the hot core and of the two glows round it, in points of a picture 900 high. */
const CORE = 0.8,
  GLOW = 4.5,
  HALO = 15;

/**
 * The channels of lightning in front of the clouds, far out over the sea. Every piece is drawn as a line of light
 * blurred by its glow. Such pieces add up without a seam where they meet, at any angle.
 */
export function createLightning(scene: THREE.Scene, chance: () => number) {
  const between = ([a, b]: [number, number]) => a + chance() * (b - a);
  const shape = new THREE.InstancedBufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3));
  shape.setIndex([0, 1, 2, 1, 3, 2]);
  const attribute = (name: string, size: number) => {
    const made = new THREE.InstancedBufferAttribute(new Float32Array(MOST_PIECES * size), size);
    shape.setAttribute(name, made);
    return made;
  };
  const ends = attribute('ends', 4),
    own = attribute('own', 3);
  const uniforms = {
    picture: { value: new THREE.Vector2(1, 1) },
    dot_: { value: 1 },
    bearing: { value: 0 },
    /** Brightness of the trunk and of the branches, and how far the light has come. */
    level: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      // ends: both ends, each as bearing and height. own: strength, 1 in the trunk, when the light gets here.
      attribute vec4 ends;
      attribute vec3 own;
      uniform vec2 picture;
      uniform vec3 level;
      uniform float dot_, bearing;
      varying vec2 spot;
      varying float long_, power;
      vec4 project(vec2 a){
        float turn=bearing+a.x;
        vec3 d=vec3(cos(a.y)*cos(turn),sin(a.y),cos(a.y)*sin(turn));
        return projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
      }
      void main(){
        vec4 a=project(ends.xy), b=project(ends.zw);
        power=own.x*mix(level.y,level.x,own.y)*smoothstep(own.z,own.z+.12,level.z*1.12);
        // Its foot stands in the mist over the sea.
        power*=mix(.12,1.,smoothstep(0.,.05,ends.y));
        vec2 p=a.xy/a.w*.5*picture, q=b.xy/b.w*.5*picture, way=q-p;
        long_=max(length(way),1e-3);
        way/=long_;
        float rim=${(HALO * 2.2).toFixed(1)}*dot_;
        spot=vec2(mix(-rim,long_+rim,position.x),position.y*rim);
        vec2 at=p+way*spot.x+vec2(-way.y,way.x)*spot.y;
        bool shown=power>.002 && a.w>0. && b.w>0.;
        gl_Position=shown?vec4(at/(.5*picture),.9999999,1.):vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float dot_;
      varying vec2 spot;
      varying float long_, power;
      // A line of light from 0 to long_, blurred over s.
      float line(float s){
        s*=dot_;
        vec2 e=tanh(1.2*vec2(spot.x,spot.x-long_)/s);
        return exp(-spot.y*spot.y/(s*s))*.5*(e.x-e.y);
      }
      void main(){
        // A weak branch is thinner, not only darker.
        float thin=mix(.6,1.3,power);
        vec3 col=vec3(1.,.96,1.)*3.2*line(${CORE.toFixed(2)}*thin)*min(1.,power*1.3);
        col+=vec3(.55,.60,1.)*power*(.55*line(${GLOW.toFixed(1)})+.16*line(${HALO.toFixed(1)}));
        gl_FragColor=vec4(col,1.);
      }`,
  });
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.visible = false;
  scene.add(mesh);

  /** The way to the middle of the flash, and how much it lights the clouds round it. */
  const spark = new THREE.Vector4();
  let kind: Flash = 'sheet',
    waiting = false,
    age = Infinity;
  function begin(bearing: number, half: number) {
    waiting = false;
    if (kind === 'sheet') return;
    const wide = Math.min(1, half / WIDE),
      side = chance() < 0.5 ? -1 : 1,
      up = kind === 'veins' ? between(VEINS_UP) : 0,
      pieces = growFlash(kind, chance, wide);
    pieces.forEach(({ from, to, power, trunk, when }, n) => {
      ends.setXYZW(n, from[0], from[1] + up, to[0], to[1] + up);
      own.setXYZ(n, power, Number(trunk), when);
    });
    ends.needsUpdate = own.needsUpdate = true;
    shape.instanceCount = pieces.length;
    const at = (uniforms.bearing.value = bearing + side * between(ASIDE) * Math.min(half, WIDE)),
      height = up || 0.33;
    spark.set(Math.cos(height) * Math.cos(at), Math.sin(height), Math.cos(height) * Math.sin(at), 0);
    age = 0;
  }
  return {
    spark,
    /** Call when it flashes. It shows with the next picture, where the player looks. */
    strike(next: Flash) {
      kind = next;
      waiting = true;
    },
    show(on: boolean) {
      mesh.visible = on && age < FLASH_LASTS;
    },
    /** `half` is half the width of the sky in view, in radians. */
    update(dt: number, bearing: number, half: number, size: THREE.Vector2) {
      age += dt;
      if (waiting) begin(bearing, half);
      uniforms.picture.value.copy(size);
      uniforms.dot_.value = Math.max(1, size.y / 900);
      mesh.visible = age < FLASH_LASTS;
      spark.w = 0;
      if (!mesh.visible || kind === 'sheet') return;
      const { trunk, branches, reached } = flashLight(kind, age);
      uniforms.level.value.set(trunk, branches, Math.min(1, reached));
      spark.w = trunk * Math.min(1, 0.4 + reached);
    },
  };
}
