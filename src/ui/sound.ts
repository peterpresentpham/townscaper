// Tiếng gảy dây ngắn theo thang ngũ cung, tổng hợp bằng WebAudio.
let ctx: AudioContext | undefined;
const SCALE = [0, 2, 5, 7, 9, 12, 14, 17];
export const sound = { on: true };
export function pluck(step: number, soft = false): void {
  if (!sound.on) return;
  ctx ??= new AudioContext(); void ctx.resume();
  const t = ctx.currentTime, f = 293.7 * 2 ** (SCALE[Math.max(0, step) % SCALE.length] / 12);
  for (const [mul, vol, len] of [[1, 0.16, 0.7], [2.01, 0.06, 0.35], [3, 0.03, 0.18]]) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(f * mul * 1.02, t); o.frequency.exponentialRampToValueAtTime(f * mul, t + 0.05);
    g.gain.setValueAtTime(vol * (soft ? 0.4 : 1), t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
  }
}
