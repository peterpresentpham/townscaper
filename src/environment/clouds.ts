import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createCloudNoise } from './cloudNoise';
import { cloudDrawing } from './cloudShape';
import type { Air } from './lighting';
import type { SkyMood } from './skyMood';
import { CLOUD_RATE } from './weather';
import { RAY_PIECES, createSkyRays } from './skyRays';

/** Pixels of the cloud picture: all the way round, and from the horizon to straight up. */
const PICTURE = { width: 6144, height: 1024 };
/** Seconds between two pictures. In between, the finished ones are carried along by the wind. */
const SPAN = 3;
/** The picture is drawn in this many pieces, spread over that time, so no single frame pays for all of it. */
const PIECES = 168;
/** The rays follow once the clouds they shine through are finished. */
const ALL = PIECES + RAY_PIECES;
/** A slow computer may fall behind, but never draws more than this in one frame. */
const MOST = 2;
/** A turn of the light wider than this is drawn at once instead of piece by piece. */
const JUMP = THREE.MathUtils.degToRad(25);
/** The way the clouds look up their shape, in kilometres a second. The clouds themselves move the other way. */
export const WIND = new THREE.Vector2(0.165, 0.052);
/** How many kilometres of sky a change in the weather crosses in one second. */
const FRONT_SPEED = 1.1;
/** The fine noise repeats after this many kilometres, see `carved` in sky.ts. */
const REPEAT = 1.2;

export type Clouds = ReturnType<typeof createClouds>;

/**
 * Solid clouds, drawn into a picture of the whole sky. The camera only looks the picture up, so
 * turning the view costs nothing. The picture knows how far away each cloud is, so the wind can
 * carry the clouds along smoothly while the next picture is on its way.
 */
export function createClouds(renderer: THREE.WebGLRenderer, mood: SkyMood) {
  const width = Math.min(PICTURE.width, renderer.capabilities.maxTextureSize);
  const fine = renderer.extensions.has('EXT_color_buffer_float');
  const [before, after, next] = [0, 1, 2].map(() => {
    const target = new THREE.WebGLRenderTarget(width, PICTURE.height, {
      depthBuffer: false,
      type: fine ? THREE.HalfFloatType : THREE.UnsignedByteType,
    });
    target.texture.wrapS = THREE.RepeatWrapping;
    target.scissorTest = true;
    // `moment` is the time at which the clouds stand exactly where the picture shows them.
    return { target, moment: 0 };
  });
  const pictures = { before, after, next };
  const uniforms = {
    cloudsBefore: { value: before.target.texture },
    cloudsAfter: { value: after.target.texture },
    cloudFade: { value: 1 },
    /** How far the wind has carried the clouds since either picture: x, z before and x, z after. */
    cloudShift: { value: new THREE.Vector4() },
    /** Where the fine noise starts right now. */
    cloudGrain: { value: new THREE.Vector2() },
  };
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      noise: { value: createCloudNoise(renderer) },
      lightDir: { value: new THREE.Vector3() },
      origin: { value: new THREE.Vector2() },
      seconds: { value: 0 },
      /** Amount of cloud overhead, then the least and the most anywhere, then the change per kilometre. */
      cover: { value: new THREE.Vector4() },
      windward: { value: WIND.clone().normalize() },
    },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: cloudDrawing,
  });
  const now = material.uniforms;
  const noise = now.noise.value as THREE.Data3DTexture;
  const rays = createSkyRays(renderer, now);
  const quad = new FullScreenQuad(material),
    wanted = new THREE.Vector3(),
    cover = new THREE.Vector4();
  let piece = ALL,
    begun = 0,
    last = -1,
    goal = 0,
    from = 0;

  function draw(n: number) {
    const { target } = pictures.next;
    if (n >= PIECES) return rays.draw(n - PIECES, target.texture);
    const left = Math.floor((n * width) / PIECES),
      right = Math.floor(((n + 1) * width) / PIECES);
    target.scissor.set(left, 0, right - left, PICTURE.height);
    renderer.setRenderTarget(target);
    quad.render(renderer);
    renderer.setRenderTarget(null);
  }
  function swap() {
    const { before: old, after: shown, next: ready } = pictures;
    Object.assign(pictures, { before: shown, after: ready, next: old });
    uniforms.cloudsBefore.value = shown.target.texture;
    uniforms.cloudsAfter.value = ready.target.texture;
    rays.swap();
  }
  function begin(seconds: number, moment: number) {
    begun = seconds;
    pictures.next.moment = moment;
    now.lightDir.value.copy(wanted);
    now.seconds.value = moment;
    now.origin.value.copy(WIND).multiplyScalar(moment).add(mood.origin);
    now.cover.value.copy(cover);
    piece = 0;
  }
  /** New weather rolls in with the wind: it has already arrived on one side, not yet on the other. */
  function forecast({ weather }: Air, usual: number, passed: number) {
    if (weather.coming !== goal) {
      from = weather.overcast;
      goal = weather.coming;
    }
    // Once it is overhead, the rest of the sky follows.
    const step = CLOUD_RATE * passed;
    if (weather.overcast === goal) from += THREE.MathUtils.clamp(goal - from, -step, step);
    const level = (overcast: number) => overcast + usual * (1 - overcast);
    const here = level(weather.overcast),
      ends = [level(from), level(goal)],
      slope = (Math.sign(goal - from) * CLOUD_RATE * (1 - usual)) / FRONT_SPEED;
    cover.set(here, Math.min(here, ...ends), Math.max(here, ...ends), slope);
  }

  return {
    noise,
    uniforms,
    /** Pictures of the sunbeams, faded with the same `cloudFade`. */
    rays: rays.uniforms,
    /** `clearing` parts the clouds for the Milky Way. Heavy weather takes no notice. */
    update(seconds: number, air: Air, clearing: number) {
      const { day } = air;
      forecast(air, mood.cover + (-0.55 - mood.cover) * clearing, last < 0 ? 0 : seconds - last);
      // Pass overhead while sun and moon change places, where the two would cancel out.
      wanted.copy(day.sun).lerp(day.moon, day.night);
      wanted.y += 4 * day.night * (1 - day.night);
      wanted.normalize();
      // From below the horizon the sun still sets the undersides of the clouds on fire.
      wanted.y = Math.max(wanted.y, -0.06);
      wanted.normalize();
      const turn = wanted.angleTo(now.lightDir.value);
      // While the sky stands still nothing would fade, so a new choice has to show at once.
      const chosen = seconds === last && (turn > 0.002 || !cover.equals(now.cover.value));
      if (last < 0 || turn > JUMP || chosen) {
        begin(seconds, seconds);
        rays.aim(day.sun);
        for (; piece < ALL; piece++) draw(piece);
        swap();
        uniforms.cloudsBefore.value = uniforms.cloudsAfter.value;
        pictures.before.moment = seconds;
        rays.uniforms.raysBefore.value = rays.uniforms.raysAfter.value;
      } else if (seconds !== last) {
        if (piece >= ALL) {
          // It starts to show after one span and is alone after two. By then it must be exactly right.
          begin(seconds, seconds + 2 * SPAN);
          rays.aim(day.sun);
        }
        // The finished picture has faded in completely by the time the next one is ready.
        const due = Math.min(ALL, piece + MOST, Math.ceil(((seconds - begun) / SPAN) * ALL));
        while (piece < due) draw(piece++);
        uniforms.cloudFade.value = (piece % ALL) / ALL;
        if (piece === ALL) swap();
      }
      last = seconds;
      const [a, b] = [seconds - pictures.before.moment, seconds - pictures.after.moment];
      uniforms.cloudShift.value.set(WIND.x * a, WIND.y * a, WIND.x * b, WIND.y * b);
      uniforms.cloudGrain.value.set(
        (mood.origin.x + WIND.x * seconds) % REPEAT,
        (mood.origin.y + WIND.y * seconds) % REPEAT,
      );
    },
  };
}
