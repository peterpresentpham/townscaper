import * as THREE from 'three';

/** How much a mood may change in one second, so a new day never starts with a jump. */
const EASE = 0.04;
/** Clouds thin out and thicken more slowly, or they would seem to change on the spot. */
const COVER_EASE = 0.012;

// eslint-disable-next-line no-restricted-properties -- the look of the sky never shapes the town
const between = (a: number, b: number) => a + Math.random() * (b - a);

/** Gives every day its own sky. Without `varied` all days look the same, as test pictures need. */
export function createSkyMood(varied: boolean) {
  const uniforms = {
    /** -1 is a golden sunset, 1 a crimson one. */
    blush: { value: 0 },
    /** Amount of thin high cloud. */
    ice: { value: 1 },
    /** Amount of small high clouds that lie in rows like the scales of a fish. */
    scales: { value: 0.75 },
  };
  /** Where in the endless field of clouds this visit starts, in kilometres. */
  const origin = new THREE.Vector2();
  /** Below 0 there are fewer clouds than usual, above 0 more. */
  let cover = 0;
  /** 0 is a still sea, 1 a breezy one. */
  let breeze = 0.45;
  let wanted = { cover: 0, blush: 0, ice: 1, scales: 0.75, breeze };

  function change() {
    if (varied)
      wanted = {
        cover: between(-0.38, 0.12),
        blush: between(-1, 1),
        ice: between(0, 1.7),
        scales: between(-0.3, 1.3),
        breeze: between(0, 1),
      };
  }
  if (varied) {
    origin.set(between(0, 4000), between(0, 4000));
    change();
    cover = wanted.cover;
    breeze = wanted.breeze;
    uniforms.blush.value = wanted.blush;
    uniforms.ice.value = wanted.ice;
    uniforms.scales.value = wanted.scales;
  }
  const ease = (from: number, to: number, dt: number, rate = EASE) =>
    from + THREE.MathUtils.clamp(to - from, -dt * rate, dt * rate);
  let last = 0,
    dark = false;
  return {
    uniforms,
    origin,
    get cover() {
      return cover;
    },
    get breeze() {
      return breeze;
    },
    /** A new mood comes with every nightfall and every morning. */
    update(seconds: number, night: number) {
      const dt = Math.max(0, seconds - last);
      last = seconds;
      if (night > 0.95 !== dark && (night > 0.95 || night < 0.05)) {
        dark = !dark;
        change();
      }
      cover = ease(cover, wanted.cover, dt, COVER_EASE);
      breeze = ease(breeze, wanted.breeze, dt);
      uniforms.blush.value = ease(uniforms.blush.value, wanted.blush, dt);
      uniforms.ice.value = ease(uniforms.ice.value, wanted.ice, dt);
      uniforms.scales.value = ease(uniforms.scales.value, wanted.scales, dt);
    },
  };
}
export type SkyMood = ReturnType<typeof createSkyMood>;
