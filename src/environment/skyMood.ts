import * as THREE from 'three';

/** How much a mood may change in one second, so a new day never starts with a jump. */
const EASE = 0.04;
/** The thin clouds far above come and go within an hour or two of the game. */
const HIGH_EASE = 0.02;

// eslint-disable-next-line no-restricted-properties -- the look of the sky never shapes the town
const chance = () => Math.random();
type Range = [number, number];
const between = ([a, b]: Range) => a + chance() * (b - a);

/**
 * What a sky is made of. The clouds of the map, see `Herd` in cloudMap.ts: `puffs`, `heaps`, `towers`, `banks`,
 * `torn` and `size`. The thin clouds far above: `ice` combed threads, `fleece` tufts in rows, `veil` soft streaks,
 * `ripple` fine waves. `drama` is how dark and burning the sunset is.
 */
const HIGH = ['ice', 'fleece', 'veil', 'ripple'] as const;
const TRAITS = ['puffs', 'heaps', 'towers', 'banks', 'torn', 'size', ...HIGH, 'drama'] as const;
type Trait = (typeof TRAITS)[number];
type Mix = Record<Trait, number>;
/** Whatever a kind does not name, it does not have. */
type Kind = Partial<Record<Trait, Range>> & { odds: number };

/** Every nightfall and every morning picks another of these. The map of the clouds changes at night only. */
const KINDS: Record<string, Kind> = {
  /** Hardly a cloud: the blue itself is the show. */
  open: {
    odds: 3,
    puffs: [0.04, 0.2],
    torn: [0.2, 0.6],
    size: [0.7, 1],
    ice: [0, 0.35],
    drama: [0, 0.5],
  },
  /** Cotton wool scattered all over a blue sky. */
  puffs: {
    odds: 4,
    puffs: [0.45, 0.8],
    heaps: [0, 0.15],
    torn: [0.15, 0.5],
    size: [0.8, 1.15],
    ice: [0, 0.3],
    drama: [0, 0.6],
  },
  /** Fair weather heaps, each on a level foot, with wide blue gaps. */
  heaps: {
    odds: 4,
    puffs: [0.2, 0.45],
    heaps: [0.4, 0.7],
    towers: [0, 0.12],
    torn: [0.1, 0.35],
    size: [0.85, 1.1],
    drama: [0.1, 0.7],
  },
  /** Great towers over the sea. */
  towers: {
    odds: 3,
    puffs: [0.1, 0.35],
    heaps: [0.2, 0.4],
    towers: [0.5, 0.85],
    torn: [0.05, 0.25],
    size: [0.9, 1.15],
    ice: [0, 0.5],
    drama: [0.2, 0.9],
  },
  /** Soft torn scraps in a fresh wind. */
  rags: {
    odds: 3,
    puffs: [0.5, 0.8],
    heaps: [0.25, 0.5],
    banks: [0, 0.25],
    torn: [0.75, 1],
    size: [0.8, 1.2],
    veil: [0, 0.5],
    drama: [0.3, 0.9],
  },
  /** Dark level banks before a bright sky, as on many evenings by the river. */
  banks: {
    odds: 3,
    puffs: [0, 0.2],
    heaps: [0, 0.15],
    banks: [0.5, 0.85],
    torn: [0.35, 0.7],
    size: [0.8, 1.1],
    ice: [0, 0.5],
    veil: [0, 0.5],
    drama: [0.7, 1],
  },
  /** Fields of fleece high up, little below. */
  fleecy: {
    odds: 3,
    puffs: [0, 0.25],
    torn: [0.4, 0.8],
    size: [0.7, 1],
    fleece: [0.9, 1.25],
    veil: [0, 0.2],
    drama: [0.4, 1],
  },
  /** Fine waves of ice, as the sea leaves in the sand. */
  rippled: {
    odds: 2,
    puffs: [0, 0.25],
    heaps: [0, 0.15],
    torn: [0.3, 0.7],
    size: [0.7, 1],
    ice: [0, 0.4],
    ripple: [1, 1.4],
    drama: [0.3, 0.9],
  },
  /** Long brush strokes of ice, and little else. */
  brushed: {
    odds: 3,
    puffs: [0.05, 0.35],
    torn: [0.5, 0.9],
    size: [0.7, 1],
    ice: [1.1, 1.5],
    veil: [0, 0.3],
    ripple: [0, 0.4],
    drama: [0.4, 1],
  },
  /** A bit of everything at every height. */
  mixed: {
    odds: 3,
    puffs: [0.2, 0.4],
    heaps: [0.2, 0.45],
    towers: [0, 0.35],
    banks: [0, 0.35],
    torn: [0.2, 0.7],
    size: [0.8, 1.2],
    ice: [0.4, 0.9],
    fleece: [0, 0.7],
    veil: [0, 0.4],
    drama: [0.3, 1],
  },
};
/** Test pages need the same sky every time. */
const USUAL: Mix = {
  puffs: 0.35,
  heaps: 0.5,
  towers: 0.15,
  banks: 0,
  torn: 0.25,
  size: 1,
  ice: 0.5,
  fleece: 0,
  veil: 0.1,
  ripple: 0,
  drama: 0.5,
};
const USUAL_MAP = 5;
/** Every map has a number of its own. */
const MANY_MAPS = 50_000;

const mixOf = (name: string) =>
  Object.fromEntries(TRAITS.map((trait) => [trait, between(KINDS[name][trait] ?? [0, 0])])) as Mix;
function pick(last?: string): string {
  const names = Object.keys(KINDS).filter((name) => name !== last);
  let roll = chance() * names.reduce((sum, name) => sum + KINDS[name].odds, 0);
  return names.find((n) => (roll -= KINDS[n].odds) < 0) ?? names[0];
}

/** Gives every day its own sky. Without `varied` all days look the same, as test pictures need. */
export function createSkyMood(varied: boolean) {
  const uniforms = {
    /** -1 is a golden sunset, 1 a crimson one. */
    blush: { value: 0 },
    /** Thin high clouds: ice, fleece, veil and ripples. */
    highKinds: { value: new THREE.Vector4() },
    drama: { value: 0 },
    highOrigin: { value: new THREE.Vector2(11, 7) },
  };
  /** Where on the map of the clouds this visit starts, in kilometres. */
  const origin = new THREE.Vector2();
  let now: Mix = { ...USUAL },
    wanted: Mix = now,
    blush = 0,
    /** 0 is a still sea, 1 a breezy one. */
    breeze = 0.45,
    wantedBreeze = breeze,
    name: string | undefined;
  /** The clouds of the map. A new object asks for a new map. */
  let herd = { ...now, seed: USUAL_MAP };
  const gather = () => {
    herd = { ...wanted, seed: Math.ceil(chance() * MANY_MAPS) };
  };

  function change() {
    if (!varied) return;
    name = pick(name);
    wanted = mixOf(name);
    blush = between([-1, 1]);
    wantedBreeze = between([0, 1]);
  }
  function show() {
    uniforms.highKinds.value.set(now.ice, now.fleece, now.veil, now.ripple);
    uniforms.drama.value = now.drama;
  }
  if (varied) {
    origin.set(between([0, 4000]), between([0, 4000]));
    uniforms.highOrigin.value.set(between([0, 900]), between([0, 900]));
    change();
    now = { ...wanted };
    gather();
    breeze = wantedBreeze;
    uniforms.blush.value = blush;
  }
  show();
  const ease = (from: number, to: number, dt: number, rate = EASE) =>
    from + THREE.MathUtils.clamp(to - from, -dt * rate, dt * rate);
  let last = 0,
    dark = false;
  return {
    uniforms,
    origin,
    get herd() {
      return herd;
    },
    get breeze() {
      return breeze;
    },
    /** Shows one kind of sky at once, for the test pages. */
    choose(kind: string) {
      if (!(kind in KINDS)) return;
      name = kind;
      now = { ...(wanted = mixOf(kind)) };
      gather();
      show();
    },
    /** A new mood comes with every nightfall and every morning. */
    update(seconds: number, night: number) {
      const dt = Math.max(0, seconds - last);
      last = seconds;
      if (night > 0.95 !== dark && (night > 0.95 || night < 0.05)) {
        dark = !dark;
        change();
        // Nobody sees the clouds of the day make way for others in the dark.
        if (varied && dark) gather();
      }
      for (const trait of HIGH) now[trait] = ease(now[trait], wanted[trait], dt, HIGH_EASE);
      now.drama = ease(now.drama, wanted.drama, dt);
      breeze = ease(breeze, wantedBreeze, dt);
      uniforms.blush.value = ease(uniforms.blush.value, blush, dt);
      show();
    },
  };
}
export type SkyMood = ReturnType<typeof createSkyMood>;
