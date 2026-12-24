import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createCloudMap, MAP_PIECES } from './cloudMap';
import { createCloudNoise } from './cloudNoise';
import { createPicture, drawStrip } from './cloudPictures';
import { cloudDrawing } from './cloudShape';
import { createCloudWindow } from './cloudWindow';
import { createHighClouds } from './highClouds';
import type { Air } from './lighting';
import type { SkyMood } from './skyMood';
import { CLOUD_RATE } from './weather';
import { DOWNWIND } from './wind';
import { RAY_PIECES, createSkyRays } from './skyRays';

/** Pixels of the cloud picture: all the way round, and from the horizon to straight up. */
const PICTURE = { width: 6144, height: 1024 };
/** Seconds between two pictures. In between, the finished ones are carried along by the wind. */
const SPAN = 8;
/** The picture is drawn in this many pieces, spread over that time, so no single frame pays for all of it. */
const PIECES = 400;
/** The rays follow once the clouds they shine through are finished. */
const ALL = PIECES + RAY_PIECES;
/** A sky that was chosen by hand is drawn over this many frames, and fades in over as many again. */
const HURRY = 14;
/** A slow computer may fall behind, but never draws more than this in one frame. */
const MOST = 2;
/** A turn of the light wider than this is drawn in a hurry. Even the change from sun to moon stays below it. */
const JUMP = THREE.MathUtils.degToRad(90);
/** The way the clouds look up their shape, in kilometres a second. The clouds themselves move the other way. */
export const WIND = DOWNWIND.clone().multiplyScalar(-0.08);
/** How many kilometres of sky a change in the weather crosses in one second. */
const FRONT_SPEED = 1.1;
/** Seconds in which the clouds of one map thin out, and those of the next gather. */
const CHANGE = 22;
/** The fine noise repeats after this many kilometres, see `curlsAt` in sky.ts. */
const REPEAT = 2.4;

/** How dark it has to be before the moon starts to light the clouds instead of the sun, and until it has taken over. */
const HANDOVER: [number, number] = [0.38, 0.92];
/** How brightly sun or moon shine on the clouds. The sun still reaches them when it has set for the town below. */
export function cloudlight(night: number) {
  const [from, to] = HANDOVER,
    { smoothstep } = THREE.MathUtils;
  return 1 - smoothstep(night, from - 0.24, from) * (1 - smoothstep(night, (from + to) / 2, to + 0.1));
}

export type Clouds = ReturnType<typeof createClouds>;

/**
 * Solid clouds, drawn into a picture of the whole sky, and once more, sharper and more often, into one of the
 * part in view, see cloudWindow.ts. The camera only looks the pictures up, so turning the view costs nothing. The
 * pictures know how far away each cloud is, so the wind can carry it along while the next one is on its way.
 */
export function createClouds(renderer: THREE.WebGLRenderer, mood: SkyMood) {
  const width = Math.min(PICTURE.width, renderer.capabilities.maxTextureSize);
  const [before, after, next] = [0, 1, 2].map(() => createPicture(renderer, width, PICTURE.height, true));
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
  const blocks = createCloudNoise(renderer),
    map = createCloudMap(renderer);
  const material = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      noise: { value: blocks.noise },
      domes: { value: blocks.domes },
      cloudMap: { value: map.texture },
      area: { value: new THREE.Vector4() },
      lightDir: { value: new THREE.Vector3() },
      origin: { value: new THREE.Vector2() },
      seconds: { value: 0 },
      /** How grey it is overhead, then the least and the most anywhere, then the change per kilometre. */
      cover: { value: new THREE.Vector4() },
      presence: { value: 1 },
      windward: { value: WIND.clone().normalize() },
    },
    vertexShader: `
      varying vec2 at;
      void main(){ at=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: cloudDrawing,
  });
  const now = material.uniforms;
  const rays = createSkyRays(renderer, now);
  const quad = new FullScreenQuad(material),
    wanted = new THREE.Vector3(),
    light = new THREE.Vector3(),
    cover = new THREE.Vector4();
  const close = createCloudWindow(renderer, quad, WIND);
  /** What the shape shader looks at while each of the two pictures is drawn. */
  type Moment = Record<'light' | 'cover' | 'area', THREE.Vector4> & { at: number; presence: number };
  const moment = (): Moment => ({
    light: new THREE.Vector4(),
    cover: new THREE.Vector4(),
    area: new THREE.Vector4(0, 0, 1, 1),
    at: 0,
    presence: 1,
  });
  const whole = moment(),
    part = moment();
  let herd = mood.herd,
    /** How much of the clouds on the map is there right now. */
    presence = 1,
    /** How far the sky has opened for the Milky Way. */
    parted = 0;
  let piece = ALL,
    begun = 0,
    close_ = false,
    last = -1,
    goal = 0,
    from = 0,
    /** Frames since something was chosen, while its picture is on the way. */
    hurry = Infinity;

  function draw(n: number) {
    aim(whole);
    if (n >= PIECES) return rays.draw(n - PIECES, pictures.next.target.texture);
    drawStrip(renderer, quad, pictures.next, n, PIECES);
  }
  /** Remembers how everything stands at `at`, so that every strip of a picture shows the same. */
  function freeze(into: Moment, at: number) {
    into.light.set(wanted.x, wanted.y, wanted.z, 0);
    into.cover.copy(cover);
    into.at = at;
    into.presence = presence * (1 - parted);
  }
  function aim({ light, cover: grey, area, at, presence: there }: Moment) {
    now.lightDir.value.set(light.x, light.y, light.z);
    now.cover.value.copy(grey);
    now.area.value.copy(area);
    now.seconds.value = at;
    now.origin.value.copy(WIND).multiplyScalar(at).add(mood.origin);
    now.presence.value = there;
  }
  function swap() {
    const { before: old, after: shown, next: ready } = pictures;
    Object.assign(pictures, { before: shown, after: ready, next: old });
    uniforms.cloudsBefore.value = shown.target.texture;
    uniforms.cloudsAfter.value = ready.target.texture;
    rays.swap();
  }
  /** Freezes the mix of two pictures that is on show into the clearer one of them, and puts the new one after it. */
  function settle() {
    const { before: old, after: shown, next: ready } = pictures,
      later = uniforms.cloudFade.value > 0.5;
    Object.assign(pictures, { before: later ? shown : old, after: ready, next: later ? old : shown });
    uniforms.cloudsBefore.value = pictures.before.target.texture;
    uniforms.cloudsAfter.value = ready.target.texture;
    rays.swap(later);
    uniforms.cloudFade.value = 0;
  }
  function begin(seconds: number, moment: number) {
    begun = seconds;
    pictures.next.moment = moment;
    freeze(whole, moment);
    piece = 0;
  }
  /** New weather rolls in with the wind: it has already arrived on one side, not yet on the other. */
  function forecast({ weather }: Air, passed: number) {
    if (weather.coming !== goal) {
      from = weather.overcast;
      goal = weather.coming;
    }
    // Once it is overhead, the rest of the sky follows.
    const step = CLOUD_RATE * passed;
    if (weather.overcast === goal) from += THREE.MathUtils.clamp(goal - from, -step, step);
    const here = weather.overcast,
      ends = [from, goal],
      slope = (Math.sign(goal - from) * CLOUD_RATE) / FRONT_SPEED;
    cover.set(here, Math.min(here, ...ends), Math.max(here, ...ends), slope);
  }

  /** Another map, in the dark. The old clouds thin out before it is painted, and the new ones gather after. */
  function exchange(passed: number, dark: boolean) {
    if (mood.herd !== herd && (presence === 0 || !dark)) {
      herd = mood.herd;
      map.begin(herd, herd.seed);
      if (!dark) while (!map.ready) map.paint();
      return !dark;
    }
    if (!map.ready) map.paint();
    else presence = THREE.MathUtils.clamp(presence + (mood.herd === herd ? passed : -passed) / CHANGE, 0, 1);
    return false;
  }
  map.begin(herd, herd.seed);
  for (let n = 0; n < MAP_PIECES; n++) map.paint();

  return {
    noise: blocks.noise,
    /** The sheet of thin clouds far above, see highClouds.ts. */
    high: { highSheet: { value: createHighClouds(renderer, herd.seed) } },
    /** For the finest curls, which are cut while the sky is shown. */
    domes: { value: blocks.domes },
    uniforms: { ...uniforms, ...close.uniforms },
    /** Pictures of the sunbeams, faded with the same `cloudFade`. */
    rays: rays.uniforms,
    /** `clearing` parts the clouds for the Milky Way. Heavy weather takes no notice. */
    update(seconds: number, air: Air, clearing: number, camera: THREE.PerspectiveCamera) {
      const { day } = air,
        passed = last < 0 ? 0 : Math.max(0, seconds - last);
      forecast(air, passed);
      parted = clearing;
      const other = exchange(passed, day.night > 0.5);
      // Pass overhead while sun and moon change places, where the two would cancel out.
      const moonlit = THREE.MathUtils.smoothstep(day.night, ...HANDOVER);
      wanted.copy(day.sun).lerp(day.moon, moonlit);
      wanted.y += 4 * moonlit * (1 - moonlit);
      wanted.normalize();
      // From below the horizon the sun still sets the undersides of the clouds on fire.
      wanted.y = Math.max(wanted.y, -0.06);
      wanted.normalize();
      const turn = wanted.angleTo(light.set(whole.light.x, whole.light.y, whole.light.z));
      // While the sky stands still nothing would fade by itself.
      const chosen = other || (seconds === last && (turn > 0.002 || !cover.equals(whole.cover)));
      if (last < 0) {
        begin(seconds, seconds);
        rays.aim(day.sun);
        for (; piece < ALL; piece++) draw(piece);
        swap();
        uniforms.cloudsBefore.value = uniforms.cloudsAfter.value;
        pictures.before.moment = seconds;
        rays.uniforms.raysBefore.value = rays.uniforms.raysAfter.value;
      } else if (turn > JUMP || chosen) {
        begin(seconds, seconds);
        rays.aim(day.sun);
        // What is shown now stays as it is until the new picture is ready.
        hurry = 0;
      } else if (hurry < 2 * HURRY) {
        hurry++;
        while (piece < Math.min(ALL, (hurry / HURRY) * ALL)) draw(piece++);
        if (hurry === HURRY) settle();
        if (hurry >= HURRY) uniforms.cloudFade.value = hurry / HURRY - 1;
        if (hurry === 2 * HURRY) {
          uniforms.cloudsBefore.value = uniforms.cloudsAfter.value;
          pictures.before.moment = pictures.after.moment;
          rays.uniforms.raysBefore.value = rays.uniforms.raysAfter.value;
          hurry = Infinity;
        }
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
      const jumped = close_ && (chosen || turn > JUMP);
      close.update(
        seconds,
        camera,
        jumped,
        (at, area) => {
          freeze(part, at);
          part.area.copy(area);
        },
        () => aim(part),
      );
      close_ = true;
      const [a, b] = [seconds - pictures.before.moment, seconds - pictures.after.moment];
      uniforms.cloudShift.value.set(WIND.x * a, WIND.y * a, WIND.x * b, WIND.y * b);
      uniforms.cloudGrain.value.set(
        (mood.origin.x + WIND.x * seconds) % REPEAT,
        (mood.origin.y + WIND.y * seconds) % REPEAT,
      );
    },
  };
}
