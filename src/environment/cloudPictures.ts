import * as THREE from 'three';

/** One picture of the clouds, or of a part of them. */
export interface CloudPicture {
  target: THREE.WebGLRenderTarget;
  /** The time at which the clouds stand exactly where the picture shows them. */
  moment: number;
  /** Which part of the sky it shows: where it starts, and its size. All of the sky is 0, 0, 1, 1. */
  area: THREE.Vector4;
}

/** Light and place are kept in full precision wherever the graphics card can draw them. */
export function createPicture(renderer: THREE.WebGLRenderer, width: number, height: number, round: boolean) {
  const target = new THREE.WebGLRenderTarget(width, height, {
    depthBuffer: false,
    type: renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
    wrapS: round ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping,
  });
  target.scissorTest = true;
  const picture: CloudPicture = { target, moment: 0, area: new THREE.Vector4(0, 0, round ? 1 : 0, 1) };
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
  target.scissor.set(left, 0, right - left, target.height);
  renderer.setRenderTarget(target);
  quad.render(renderer);
  renderer.setRenderTarget(null);
}
