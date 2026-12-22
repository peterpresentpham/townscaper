import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createCloudNoise } from './cloudNoise';
import { cloudDrawing } from './cloudShape';
import type { Air } from './lighting';
import type { SkyMood } from './skyMood';
import { RAY_PIECES, createSkyRays } from './skyRays';

/** Pixels of the cloud picture: all the way round, and from the horizon to straight up. */
const PICTURE = { width: 6144, height: 768 };
/** The picture is drawn in this many pieces, one a frame, so no single frame pays for all of it. */
const PIECES = 96;
/** The rays follow once the clouds they shine through are finished. */
const ALL = PIECES + RAY_PIECES;
/** A change of light or weather larger than this is drawn at once instead of piece by piece. */
const JUMP = { angle: THREE.MathUtils.degToRad(25), overcast: 0.9 };

export type Clouds = ReturnType<typeof createClouds>;

/**
 * Solid clouds, drawn into a picture of the whole sky. The camera only looks the picture up, so
 * turning the view costs nothing. A new picture is always on its way, and each fades into the next.
 */
export function createClouds(renderer: THREE.WebGLRenderer, mood: SkyMood) {
  const width = Math.min(PICTURE.width, renderer.capabilities.maxTextureSize);
  const [before, after, next] = [0, 1, 2].map(() => {
    const t = new THREE.WebGLRenderTarget(width, PICTURE.height, { depthBuffer: false });
    t.texture.wrapS = THREE.RepeatWrapping;
    t.scissorTest = true;
    return t;
  });
  const pictures = { before, after, next };
  const uniforms = {
    cloudsBefore: { value: before.texture },
    cloudsAfter: { value: after.texture },
    cloudFade: { value: 1 },
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      noise: { value: createCloudNoise(renderer) },
      lightDir: { value: new THREE.Vector3() },
      origin: { value: mood.origin },
      seconds: { value: -1 },
      overcast: { value: 0 },
    },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: cloudDrawing,
  });
  const noise = material.uniforms.noise.value as THREE.Data3DTexture;
  const rays = createSkyRays(renderer, material.uniforms);
  const quad = new FullScreenQuad(material),
    wanted = new THREE.Vector3();
  let piece = ALL;

  function draw(n: number) {
    if (n >= PIECES) return rays.draw(n - PIECES, pictures.next.texture);
    const from = Math.floor((n * width) / PIECES),
      to = Math.floor(((n + 1) * width) / PIECES);
    pictures.next.scissor.set(from, 0, to - from, PICTURE.height);
    renderer.setRenderTarget(pictures.next);
    quad.render(renderer);
    renderer.setRenderTarget(null);
  }
  function swap() {
    const { before: old, after: shown, next: ready } = pictures;
    Object.assign(pictures, { before: shown, after: ready, next: old });
    uniforms.cloudsBefore.value = shown.texture;
    uniforms.cloudsAfter.value = ready.texture;
    rays.swap();
  }

  return {
    noise,
    uniforms,
    /** Pictures of the sunbeams, faded with the same `cloudFade`. */
    rays: rays.uniforms,
    /** `clearing` parts the clouds for the Milky Way. Heavy weather takes no notice. */
    update(seconds: number, { day, weather }: Air, clearing: number) {
      const usual = mood.cover + (-0.55 - mood.cover) * clearing;
      const cover = weather.overcast + usual * (1 - weather.overcast);
      // Pass overhead while sun and moon change places, where the two would cancel out.
      wanted.copy(day.sun).lerp(day.moon, day.night);
      wanted.y += 4 * day.night * (1 - day.night);
      wanted.normalize();
      // From below the horizon the sun still sets the undersides of the clouds on fire.
      wanted.y = Math.max(wanted.y, -0.06);
      wanted.normalize();
      const now = material.uniforms;
      const jump =
        now.seconds.value < 0 ||
        wanted.angleTo(now.lightDir.value) > JUMP.angle ||
        Math.abs(cover - now.overcast.value) > JUMP.overcast;
      if (piece >= ALL || jump) {
        const still =
          now.seconds.value === seconds && now.overcast.value === cover && wanted.angleTo(now.lightDir.value) < 0.002;
        if (still) return;
        now.lightDir.value.copy(wanted);
        now.seconds.value = seconds;
        now.overcast.value = cover;
        rays.aim(day.sun);
        piece = 0;
      }
      if (jump) {
        for (; piece < ALL; piece++) draw(piece);
        swap();
        uniforms.cloudsBefore.value = uniforms.cloudsAfter.value;
        rays.uniforms.raysBefore.value = rays.uniforms.raysAfter.value;
        return;
      }
      // The finished picture has faded in completely by the time the next one is ready.
      draw(piece++);
      uniforms.cloudFade.value = (piece % ALL) / ALL;
      if (piece === ALL) swap();
    },
  };
}
