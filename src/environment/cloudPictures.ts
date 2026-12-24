import * as THREE from 'three';

/** Everything about the clouds that changes with the weather and the hour. A picture shows one such state. */
export interface CloudState {
  light: THREE.Vector3;
  /** How grey it is overhead, then the least and the most anywhere, then the change per kilometre. */
  cover: THREE.Vector4;
  /** How much there is of the clouds on the map, from 0 to 1. */
  presence: number;
}
export const cloudState = (): CloudState => ({
  light: new THREE.Vector3(0, 1, 0),
  cover: new THREE.Vector4(),
  presence: 1,
});
export function copyState(from: CloudState, into: CloudState) {
  into.light.copy(from.light);
  into.cover.copy(from.cover);
  into.presence = from.presence;
}

/** One picture of the clouds, or of a part of them. */
export interface CloudPicture {
  target: THREE.WebGLRenderTarget;
  /** The time at which the clouds stand exactly where the picture shows them. */
  moment: number;
  /** Which part of the sky it shows: where it starts, and its size. All of the sky is 0, 0, 1, 1. */
  area: THREE.Vector4;
  state: CloudState;
}

/** Light and place are kept in full precision wherever the graphics card can draw them. */
export function createPicture(renderer: THREE.WebGLRenderer, width: number, height: number, round: boolean) {
  const target = new THREE.WebGLRenderTarget(width, height, {
    depthBuffer: false,
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    wrapS: round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
    // The whole sky also needs smaller copies of itself, see `blown` in skyColour.ts.
    minFilter: round ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter,
  });
  target.scissorTest = true;
  const picture: CloudPicture = {
    target,
    moment: 0,
    area: new THREE.Vector4(0, 0, round ? 1 : 0, 1),
    state: cloudState(),
  };
  return picture;
}

/** Draws strip `n` of `pieces` from left to right. */
export function drawStrip(
  renderer: THREE.WebGLRenderer,
  quad: { render(renderer: THREE.WebGLRenderer): void },
  { target }: CloudPicture,
  n: number,
  pieces: number,
) {
  const left = Math.floor((n * target.width) / pieces),
    right = Math.floor(((n + 1) * target.width) / pieces);
  // The smaller copies are made once, when the picture is complete.
  target.texture.generateMipmaps = target.texture.minFilter !== THREE.LinearFilter && n === pieces - 1;
  target.scissor.set(left, 0, right - left, target.height);
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
}
