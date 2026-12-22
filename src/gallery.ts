import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Kit, makeMaterials, bendGroup, bendPoint } from './render/kit';
import { createCloudNoise } from './environment/cloudNoise';
import { PIECES, C, house } from './building/pieces';

type View = 'pieces' | 'street';
interface State {
  view: View;
  night: boolean;
  bend: number;
  seed: number;
}

function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Thiếu phần tử #${id}`);
  return el as T;
}
const bendInput = $<HTMLInputElement>('bend');
const q = new URLSearchParams(location.search);
const state: State = {
  view: q.get('view') === 'street' ? 'street' : 'pieces',
  night: q.has('night'),
  bend: +(q.get('bend') ?? 0.35),
  seed: +(q.get('seed') ?? 7),
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(),
  camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = 1.5;
controls.minDistance = 5;
controls.maxDistance = 60;

const mats = makeMaterials({ noise: { value: createCloudNoise(renderer) } });
const sun = new THREE.DirectionalLight();
sun.position.set(-11, 17, 15);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
sun.shadow.normalBias = 0.03;
sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -15, near: 1, far: 60 });
const sky = new THREE.HemisphereLight();
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(90, 48).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ roughness: 1 }),
);
floor.position.y = -0.21;
floor.receiveShadow = true;
const lamps = Array.from({ length: 6 }, () => new THREE.PointLight('#ff9a45', 0, 7, 1.6));
scene.add(sun, sky, floor, ...lamps);

let group: THREE.Group | undefined,
  kit: Kit,
  tags: [HTMLElement, THREE.Vector3][] = [];
function rebuild(): void {
  if (group) {
    scene.remove(group);
    group.children.forEach((m) => {
      if (m instanceof THREE.Mesh) m.geometry.dispose();
    });
  }
  $('tags').replaceChildren();
  tags = [];
  kit = new Kit(state.seed);
  if (state.view === 'pieces') {
    PIECES.forEach(([name, make], i) => {
      const x = ((i % 4) - 1.5) * 4.3,
        z = i < 4 ? -4 : 3.2;
      kit.box(3.5, 0.2, 2.5, [x, -0.1, z + 0.3], '#cdb891');
      kit.at([x, 0, z], 0, () => make(kit));
      const el = Object.assign(document.createElement('div'), { className: 'tag', textContent: name });
      $('tags').append(el);
      tags.push([el, new THREE.Vector3(x, -0.1, z + 1.7)]);
    });
  } else {
    const widths = Array.from({ length: 6 }, () => 2.7 + kit.r() * 0.8),
      total = widths.reduce((a, b) => a + b);
    let x = -total / 2,
      last = 0;
    for (const w of widths) {
      let floors = 1 + Math.floor(kit.r() * 3);
      if (floors === last) floors = (floors % 3) + 1;
      last = floors;
      kit.at([x + w / 2, 0, 0], 0, () => house(kit, { w, floors }));
      x += w;
    }
    kit.add(new THREE.BoxGeometry(total + 0.4, 0.2, 6.1, 48), C.stone, { p: [0, -0.1, -1.55] }); // chia đoạn để uốn được
    for (let i = 0; i < total / 0.6; i++)
      for (let j = 0; j < 6; j++)
        // đường lát đá
        kit.box(0.57, 0.1, 0.57, [-total / 2 + 0.3 + i * 0.6, -0.15 + kit.r() * 0.02, 1.79 + j * 0.6], '#9b8f7c', {
          jitter: 0.13,
        });
  }
  group = kit.build(mats);
  scene.add(group);
  applyBend();
  applyUi();
}
function applyBend(): void {
  const k = state.view === 'street' ? state.bend * 0.07 : 0;
  if (group) bendGroup(group, k);
  lamps.forEach((l, i) => {
    const p = kit.lamps[i];
    l.visible = !!p;
    if (p) {
      const [x, z] = bendPoint(p.x, p.z, k);
      l.position.set(x, p.y, z);
    }
  });
}
function applyUi(): void {
  const n = state.night,
    street = state.view === 'street';
  scene.background = new THREE.Color(n ? '#1d2a44' : '#f0d9b0');
  scene.fog = new THREE.Fog(scene.background, 35, 85);
  floor.material.color.set(n ? '#39415a' : '#dcc398');
  sun.color.set(n ? '#8ea8e0' : '#ffe2b0');
  sun.intensity = n ? 0.7 : 3;
  sky.color.set(n ? '#5a6da8' : '#dbe9f2');
  sky.groundColor.set(n ? '#3a2a2a' : '#c79a62');
  sky.intensity = n ? 0.9 : 1.5;
  mats.glow.color.setScalar(n ? 1.7 : 0.75);
  lamps.forEach((l) => {
    l.intensity = n ? 14 : 0;
  });
  $('pieces').ariaPressed = String(!street);
  $('street').ariaPressed = String(street);
  $('night').ariaPressed = String(n);
  $('shuffle').hidden = $('bendbox').hidden = !street;
  bendInput.value = String(state.bend);
}
function frame(): void {
  // lùi camera khi màn hình hẹp
  const far = Math.max(1, 1.5 / camera.aspect);
  if (state.view === 'street') {
    controls.target.set(0, 2.4, 0);
    camera.position.set(-9 * far, 2.4 + 8 * far, 27 * far);
  } else {
    controls.target.set(0, 0.7, 0.3);
    camera.position.set(-3 * far, 0.7 + 13 * far, 20 * far);
  }
}
function resize(): void {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
const show = (v: View) => {
  state.view = v;
  rebuild();
  frame();
};
$('pieces').onclick = () => show('pieces');
$('street').onclick = () => show('street');
$('night').onclick = () => {
  state.night = !state.night;
  applyUi();
};
$('shuffle').onclick = () => {
  // eslint-disable-next-line no-restricted-properties -- shuffling picks a new seed on purpose
  state.seed = Math.floor(Math.random() * 1e6);
  rebuild();
};
bendInput.oninput = () => {
  state.bend = bendInput.valueAsNumber;
  applyBend();
};
addEventListener('resize', resize);
resize();
rebuild();
frame();
const v = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  for (const [el, p] of tags) {
    v.copy(p).project(camera);
    el.style.transform = `translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px) translate(-50%,-50%)`;
  }
});
