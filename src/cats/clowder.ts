import * as THREE from 'three';
import { hash } from '../core/grid';
import type { Weather } from '../environment/weather';
import type { Footprint } from '../render/contact';
import type { Nook } from '../render/kit';
import { COATS, createCatBatches, PACE, type Pose } from './cat';
import { Way } from './sculpted';

/** Most cats a town can have, and how many good places it takes for each. */
const MOST = 6,
  PLACES = 5;
/** Cats keep this far from each other, and at most this many share a habit. */
const APART = 4.5,
  ALIKE = 2;
/** Rounds of their legs in a second, seconds to turn round, and to come out or go in. */
const STEPS = 0.95,
  TURN = 1.1,
  FADE = 1.4;
/** More rain or snow than this, and they stay indoors. */
const DRY = 0.04;
const SPEED = PACE * STEPS;

interface Cat {
  key: string;
  nook: Nook;
  coat: number;
  size: number;
  /** A number of its own from 0 to 1, for its habits. */
  own: number;
  pose: Pose;
  place: THREE.Vector3;
  turn: number;
  /** Still welcome where it is. */
  stays: boolean;
}
const numbers = ({ spot }: Nook) => [spot.x, spot.y, spot.z].map((n) => Math.round(20 * n));
const habit = (n: Nook) => (n.to ? 'stroll' : n.rest);

/** Picks the places. The same town always has the same cats in the same places. */
export function settle(nooks: Nook[]) {
  const wanted = Math.min(MOST, Math.floor(nooks.length / PLACES)),
    order = nooks.map((nook) => ({ nook, rank: hash(...numbers(nook), 91) })).sort((a, b) => a.rank - b.rank),
    taken: Nook[] = [];
  for (const { nook } of order) {
    if (taken.length >= wanted) break;
    if (taken.some((t) => t.spot.distanceTo(nook.spot) < APART)) continue;
    if (taken.filter((t) => habit(t) === habit(nook)).length >= ALIKE) continue;
    taken.push(nook);
  }
  return taken;
}

/**
 * Where a strolling cat is after `seconds`: `share` of its way, whether it walks, and how far it has turned to
 * the way back. It walks, sits for a while, turns round and walks back.
 */
export function stroll(seconds: number, length: number, own: number) {
  const walk = length / SPEED,
    rest = 9 + 16 * own,
    half = walk + rest + TURN,
    t = (seconds + own * 97) % (2 * half),
    back = t >= half,
    now = back ? t - half : t,
    walking = now < walk,
    turned = THREE.MathUtils.smoothstep(now, walk + rest, half);
  const done = Math.min(1, now / walk);
  return {
    share: back ? 1 - done : done,
    walking,
    turning: turned > 0,
    turn: Math.PI * (Number(back) + turned),
    now,
    walk,
  };
}

/** The cats of the town: they sleep on sills and benches, sit by doors and stroll along the quays. */
export function createClowder(scene: THREE.Scene, onReady: () => void) {
  const batches = createCatBatches(scene, 2 * MOST, onReady);
  let cats: Cat[] = [],
    time = 0;

  function live(cat: Cat, dt: number, inside: boolean) {
    const { nook, pose, own } = cat;
    const out = !inside && cat.stays;
    // With motion off no time goes by, so it is simply there or not.
    pose.shown = dt ? THREE.MathUtils.clamp(pose.shown + (out ? dt : -dt) / FADE, 0, 1) : Number(out);
    pose.clock = time * (0.9 + 0.2 * own) + 40 * own;
    // Now and then it looks at something else.
    const beat = pose.clock / (3.5 + 3 * own),
      look = (n: number) => 1.5 * (hash(Math.floor(n), Math.round(own * 999), 92) - 0.5),
      glance = THREE.MathUtils.lerp(look(beat - 1), look(beat), THREE.MathUtils.smoothstep(beat % 1, 0, 0.12));
    cat.place.copy(nook.spot);
    cat.turn = nook.facing;
    pose.stride = 0;
    pose.headPitch = 0;
    if (!nook.to) {
      pose.way = nook.rest === 'sit' ? Way.Sitting : own < 0.5 ? Way.Curled : Way.Loaf;
      pose.headYaw = pose.way === Way.Sitting ? glance : 0;
      return;
    }
    const way = nook.to.clone().sub(nook.spot),
      { share, walking, turning, turn, now, walk } = stroll(time, way.length(), own);
    cat.place.addScaledVector(way, share);
    cat.turn = Math.atan2(way.x, way.z) + turn;
    pose.way = walking || turning ? Way.Walking : Way.Sitting;
    pose.headYaw = walking ? 0.3 * glance : turning ? 0.5 : glance;
    // It sets off and stops with short steps.
    pose.stride = walking ? THREE.MathUtils.smoothstep(Math.min(now, walk - now), -0.1, 0.35) : turning ? 0.35 : 0;
    pose.gait = 2 * Math.PI * STEPS * now;
  }

  return {
    layout(nooks: Nook[]) {
      const chosen = new Map(settle(nooks).map((nook) => [numbers(nook).join(), nook])),
        first = !cats.length;
      for (const cat of cats) {
        const nook = chosen.get(cat.key);
        cat.stays = !!nook;
        if (nook) cat.nook = nook;
        chosen.delete(cat.key);
      }
      // One whose bench or door is gone is gone with it.
      const left = new Set(nooks.map((nook) => numbers(nook).join()));
      cats = cats.filter((cat) => left.has(cat.key));
      for (const [key, nook] of chosen) {
        const n = numbers(nook);
        cats.push({
          key,
          nook,
          coat: Math.floor(hash(...n, 93) * COATS.length),
          size: 0.95 + 0.17 * hash(...n, 94),
          own: hash(...n, 95),
          pose: { way: Way.Sitting, headYaw: 0, headPitch: 0, gait: 0, stride: 0, clock: 0, shown: Number(first) },
          place: nook.spot.clone(),
          turn: nook.facing,
          stays: true,
        });
      }
    },
    animate(dt: number, { rain, snow }: Weather, camera: THREE.PerspectiveCamera) {
      time += dt;
      const inside = Math.max(rain, snow) > DRY;
      cats = cats.filter((cat) => cat.stays || cat.pose.shown > 0);
      for (const cat of cats.slice(0, 2 * MOST)) {
        live(cat, dt, inside);
        batches.add(cat.place, cat.turn, cat.size, cat.coat, cat.pose, camera);
      }
      batches.flush();
    },
    /** For the shade under them. */
    resting: (): Footprint[] =>
      cats
        .filter((cat) => cat.pose.shown > 0.5)
        .map(({ place, turn, size, pose }) => ({
          spot: place,
          wide: (pose.way === Way.Walking ? 0.03 : 0.12) * size,
          deep: 0.2 * size,
          turn,
        })),
    cats: () => cats,
  };
}
