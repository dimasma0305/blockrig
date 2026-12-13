// Original phonk cue. No samples. A short pickup, then four bars of syncopated bass,
// metallic call and response and a half-time clap. The second phrase opens up over the hero pose.
import { rng } from "../video/motion.js";

const rate = 48000, tau = Math.PI * 2;
const hz = note => 440 * 2 ** ((note - 69) / 12);

export function phonk(seconds, seed = 1, bpm = 150) {
  // Keep the first hit aligned to the word even when changing the dance tempo.
  const step = 60 / bpm / 4, drop = 0.8 / step;
  const n = Math.ceil(rate * seconds), left = new Float32Array(n), right = new Float32Array(n), rand = rng(seed);
  function hit(when, duration, pan, sample) {
    const start = Math.round(when * step * rate), frames = Math.round(duration * rate);
    for (let i = 0; i < frames && start + i < n; i++) {
      const t = i / rate;
      const x = sample(t) * Math.min(1, i / 44, (frames - i) / 420);
      left[start + i] += x * (1 - pan);
      right[start + i] += x * (1 + pan);
    }
  }
  function bell(at, note, gain, pan) {
    const f = hz(note);
    hit(at, 0.45, pan, t => {
      const p = tau * f * t;
      const body = Math.sin(p + 1.4 * Math.sin(2.02 * p) * Math.exp(-32 * t)) + 0.52 * Math.sin(p * 1.493);
      return gain * Math.tanh(2.1 * body) * Math.exp(-10 * t);
    });
  }
  function bass(at, note, length, glide) {
    // Pitch envelopes are integrated into phase so the sub stays continuous on the slide.
    const f = hz(note);
    hit(at, 0.2, 0, t => 1.25 * Math.sin(tau * (48 * t + 2.9 * (1 - Math.exp(-65 * t)))) * Math.exp(-20 * t));
    hit(at, length * step, 0, t => {
      const p = tau * f * (t + 0.015 * (1 - Math.exp(-55 * t)) + (glide ? 2.2 * Math.max(0, t - 0.1) ** 2 : 0));
      const sub = Math.sin(p) + 0.25 * Math.sin(2 * p) + 0.13 * Math.sin(3 * p);
      return 0.8 * Math.tanh(sub * 2.4) * Math.min(1, t * 25) * Math.exp(-1.9 * t);
    });
  }
  function noise(at, length, pan, amp, decay) {
    let last = 0;
    hit(at, length, pan, t => {
      const x = rand() * 2 - 1, y = x - last; last = x;
      return amp * y * Math.exp(-decay * t);
    });
  }
  // Filter-like opening sweep and the pitched pickup. Leave the last sixteenth empty.
  bell(0, 77, 0.18, -0.2); bell(drop * 3 / 8, 76, 0.16, 0.2); bell(drop * 0.75, 72, 0.22, 0);
  hit(0, 0.70, 0, t => (rand() - 0.5) * t * t * 0.32 + Math.sin(tau * (72 * t + 94 * t * t)) * 0.07);
  const hook = [[0, 65], [3, 72], [5, 68], [7, 65], [10, 64], [12, 65], [14, 60]];
  for (let bar = 0; (drop + 16 * bar) * step < seconds; bar++) {
    const at = drop + bar * 16, root = [29, 25, 32, 24][bar % 4];
    for (const [k, len, pitch] of [[0, 5, root], [6, 2, root + 12], [9, 3, root], [12, 3, root + (bar % 2 ? 7 : 0)]])
      bass(at + k, pitch, len, k === 12 && bar % 2 === 1);
    for (const [k, note] of hook) {
      const lead = bar % 2 && k >= 10 ? [72, 68, 67][k / 2 - 5] : note;
      bell(at + k, lead, k === 0 ? 0.49 : 0.37, (k % 3 - 1) * 0.12);
      bell(at + k + 1.5, lead + (bar % 4 >= 2 ? 12 : 0), 0.09, 0.6 * (bar % 2 ? 1 : -1));
    }
    for (const k of [0, 2, 4, 6, 7, 9, 10, 12, 14, 15, 15.5]) noise(at + k, 0.09, rand() - 0.5, k % 2 ? 0.07 : 0.12, 55);
    for (const k of [4, 12]) {
      for (const slip of [0, 0.11, 0.23]) noise(at + k + slip, 0.18, 0, 0.26, 27);
      hit(at + k, 0.16, 0, t => 0.38 * Math.sin(tau * 184 * t) * Math.exp(-22 * t));
    }
    if (bar % 2 === 0) noise(at, 0.5, 0.18, 0.19, 8);
  }
  for (const x of [left, right]) for (let i = 0; i < n; i++) {
    x[i] = 0.85 * Math.tanh(x[i] * 1.14) * Math.min(1, (n - i - 1) / (rate * 0.16));
  }
  return [left, right];
}
