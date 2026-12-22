// How a gull moves its body: wing beats, gliding, braking before a landing, and what it does at rest.
import * as THREE from 'three';
import { resting, type Bird } from './bird';

const { clamp, smoothstep, damp, lerp } = THREE.MathUtils;
const angleTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Gulls look about in quick turns with pauses between them. */
function lookAbout(b: Bird, dt: number, random: () => number) {
  const { gaze } = b;
  gaze.time -= dt;
  if (gaze.time > 0) return;
  const idle = resting(b),
    dice = random();
  if (idle && dice < 0.16) {
    // Preening: the bill goes into the feathers of the back.
    gaze.yaw = (random() < 0.5 ? -1 : 1) * 1.7;
    gaze.pitch = 0.55;
    gaze.time = 1.6 + 2 * random();
  } else if (idle && dice < 0.24) {
    gaze.yaw = 0;
    gaze.pitch = -0.6; // calling
    gaze.time = 0.9;
  } else {
    gaze.yaw = (idle ? 1.25 : 0.32) * (2 * random() - 1);
    gaze.pitch = (idle ? 0.3 : 0.12) * (random() - 0.35);
    gaze.time = 0.5 + 2.4 * random();
  }
}

export function moveBody(b: Bird, dt: number, time: number, night: number, random: () => number) {
  const { pose, rotation } = b;
  const idle = resting(b);
  lookAbout(b, dt, random);
  b.asleep = damp(b.asleep, idle && night > 0.75 && b.burst <= 0 ? 1 : 0, 0.8, dt);

  // Near the perch the body rears up, the wings brake and the feet reach forward.
  const brake = b.mode === 'final' && b.path ? smoothstep(b.clock / b.path.seconds, 0.5, 0.92) : 0;

  // ---------- Wing beat ----------
  b.rhythm -= dt;
  if (b.rhythm <= 0) {
    b.beating = !b.beating;
    b.rhythm = b.beating ? 1.1 + 2.1 * random() : 1.6 + 3.2 * random();
  }
  let effort = b.beating ? 0.62 : 0;
  if (b.mode === 'soar' || b.mode === 'skim') effort *= 0.35;
  effort = clamp(effort + 0.42 * b.climb + 0.3 * (3.7 - b.speed), 0, 0.9);
  if (b.burst > 0) effort = 1;
  if (brake) effort = lerp(effort, 0.75, brake);
  b.power = damp(b.power, idle ? 0 : effort, 4.5, dt);
  b.phase += dt * (10.4 + 1.1 * Math.sin(b.look * 2 + b.size * 40) + 5.5 * smoothstep(b.power, 0.65, 1) + 4 * brake);
  const beat = Math.sin(b.phase),
    raising = Math.max(0, Math.cos(b.phase));
  const p = b.power;
  // Wings give a little in the wind while gliding.
  const sway = 0.03 * Math.sin(1.7 * time + 9 * b.size);
  const arm = lerp(0.13 + sway, 0.1 + 0.66 * beat, p) + 0.34 * brake;
  // On the way up the hand hangs and folds back, on the way down it is pressed flat.
  const hand = lerp(-0.2 - sway, -0.55 * raising - 0.05 + 0.16 * Math.max(0, -Math.cos(b.phase)), p);
  const sweep = lerp(0.5 + 0.05 * clamp(b.speed - 4, 0, 3), 0.28 + 0.42 * raising, p) - 0.22 * brake;
  const ease = idle ? 1 : 1 - Math.exp(-22 * dt);
  pose.arm += (arm - pose.arm) * ease;
  pose.hand += (hand - pose.hand) * ease;
  pose.sweep += (sweep - pose.sweep) * ease;
  pose.flex = p * -0.5 * Math.cos(b.phase) * -1 + 0.12 * (1 - p);
  pose.fold = damp(pose.fold, idle ? 1 : 0, idle ? 5.5 : 13, dt);
  if (idle && pose.fold > 0.995) pose.fold = 1;

  // ---------- Body ----------
  const bank = idle ? 0 : clamp(-Math.atan((b.speed * b.turning) / 4.2), -0.95, 0.95);
  rotation.z = damp(rotation.z, bank * (1 - brake), 5, dt);
  const slope = Math.atan2(b.climb, Math.max(1.5, b.speed));
  let pitch = -0.75 * slope - 0.03;
  if (b.mode === 'perched') pitch = -0.2 + 0.1 * b.asleep;
  else if (b.mode === 'afloat') pitch = -0.07;
  pitch = lerp(pitch, -0.72, brake);
  rotation.x = damp(rotation.x, pitch, idle ? 7 : 6, dt);

  pose.tail = damp(pose.tail, idle ? 0 : clamp(brake + 0.3 * Math.abs(rotation.z) + 0.16, 0, 1), 6, dt);
  // On its feet, the legs stay upright whatever the body does.
  const legs = b.mode === 'perched' ? -rotation.x : b.mode === 'afloat' ? 0.4 : lerp(1.52, -rotation.x - 0.45, brake);
  pose.legs = damp(pose.legs, legs, idle ? 12 : 5, dt);
  pose.neck = damp(pose.neck, idle ? 1 - 0.75 * b.asleep : 0.45 * brake, 5, dt);
  const back = b.gaze.yaw < 0 ? -2.45 : 2.45;
  const turned = lerp(b.gaze.yaw + (idle ? 0 : 0.35 * b.turning), back, b.asleep);
  const nod = b.gaze.pitch > 0.5 ? 0.08 * Math.sin(13 * time) : 0;
  pose.headYaw = damp(pose.headYaw, turned, 11 - 8 * b.asleep, dt);
  // The head stays level while the body tips.
  pose.headPitch = damp(pose.headPitch, lerp(b.gaze.pitch + nod, 0.3, b.asleep) - 0.85 * rotation.x, 11, dt);
}

/** Turns towards `yaw` like something with weight: the turn builds up and dies away. */
export function turnTo(b: Bird, yaw: number, most: number, dt: number) {
  const error = angleTo(b.rotation.y, yaw);
  b.turning = damp(b.turning, clamp(1.9 * error, -most, most), 3.6, dt);
  b.rotation.y += b.turning * dt;
}
export { angleTo };
