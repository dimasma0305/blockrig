// The instruments and the studio for blockrig's scored music (music-score.mjs): stereo 48 kHz, all synthesised in code
// (no samples, nothing to credit). Instruments write into a Track (L, R, and M for mono voices panned at mixdown).
//   keys:    epiano (FM Rhodes-like), piano (the modelled piano of music-piano.mjs), mallet (marimba, vibes, glock, bell,
//            celesta, music box, xylophone); whistle, cowbell (pitched, phonk), bass808
//   strings: pluck (Karplus-Strong guitar / harp / pizzicato), analog (detuned saw / square / triangle voices through a
//            resonant filter: pads, strings, brass, synth leads, clarinet, synth bass), subBass
//   drums:   kick, snare, clap, hat (closed / open), shaker, woodblock, snap, rim, tom, crash, riser, crackle (vinyl)
//   studio:  Biquad, reverb (Freeverb), pingPong delay, master (EQ, glue compression, lookahead limiter, loudness)
import { pianoNote } from "./music-piano.mjs";

export const SR = 48000;
const TAU = Math.PI * 2;
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "Bb4" / "C#3" (scribbletune's note names) -> MIDI number (C4 = 60). */
export function noteMidi(name) {
  const m = /^([A-G])(#|b)?(-?\d+)$/.exec(name); if (!m) throw new Error(`not a note: ${name}`);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}
/** A seeded random generator (mulberry32): the same seed always gives the same music. */
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const db = (d) => 10 ** (d / 20);

/** A stereo track. M is a mono bus for mono voices (the piano), folded in at `pan` by mix(). */
export class Track {
  constructor(n, pan = 0) { this.n = n; this.L = new Float32Array(n); this.R = new Float32Array(n); this.M = null; this.pan = pan; }
  mono() { return (this.M ??= new Float32Array(this.n)); }
  fold() { if (!this.M) return; const [gl, gr] = panGains(this.pan); for (let i = 0; i < this.n; i++) { this.L[i] += this.M[i] * gl; this.R[i] += this.M[i] * gr; } this.M = null; }
}
/** Equal-power pan, unity in the centre. */
export function panGains(pan) { const a = (Math.max(-1, Math.min(1, pan)) + 1) * Math.PI / 4; return [Math.cos(a) * Math.SQRT2, Math.sin(a) * Math.SQRT2]; }
const at = (t0) => Math.max(0, Math.round(t0 * SR));

/** RBJ biquad: lowpass, highpass, bandpass, peak (gain in dB). */
export class Biquad {
  constructor(type, f, q = 0.707, gain = 0) { this.z1 = 0; this.z2 = 0; this.set(type, f, q, gain); }
  set(type, f, q = 0.707, gain = 0) {
    const w = TAU * Math.min(f, SR * 0.45) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (gain / 40);
    let b0, b1, b2, a0, a1, a2;
    if (type === "lowpass") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === "highpass") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === "bandpass") { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; } // peak
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0; return this;
  }
  run(x) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y; }
}
/** Zavalishin's state-variable filter (stable under fast cutoff changes): lp(x), then .bp / .hp. */
class SVF {
  constructor() { this.ic1 = 0; this.ic2 = 0; this.set(1000, 0.707); }
  set(fc, q) { const g = Math.tan(Math.PI * Math.min(Math.max(fc, 20), SR * 0.45) / SR), k = 1 / q; this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2; }
  lp(x) { const v3 = x - this.ic2, v1 = this.a1 * this.ic1 + this.a2 * v3, v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3; this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2; this.bp = v1; return v2; }
}
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };

// ---------------------------------------------------------------- keys

/** Electric piano: two-operator FM with a bright "tine" on the attack and a gentle stereo tremolo. */
export function epiano(tr, t0, m, dur, vel, { pan = 0 } = {}) {
  const f = mtof(m), i0 = at(t0), len = Math.round(Math.min(dur + 0.35, 4) * SR), [gl, gr] = panGains(pan), dec = Math.max(0.45, 0.8 + (m - 48) / 30);
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.002) * Math.exp(-t * dec) * (t < dur ? 1 : Math.exp(-(t - dur) * 16));
    const idx = (0.7 + vel * 1.5) * Math.exp(-t * 5) + 0.15;
    const v = Math.sin(TAU * f * t + idx * Math.sin(TAU * f * t)) + 0.1 * vel * Math.sin(TAU * f * 14 * t) * Math.exp(-t * 70);
    const trem = 0.16 * Math.sin(TAU * 4.3 * (t0 + t)), s = v * env * vel;
    tr.L[i0 + i] += s * gl * (1 - trem); tr.R[i0 + i] += s * gr * (1 + trem);
  }
}
/** The modelled acoustic piano (music-piano.mjs), on the track's mono bus. */
export function piano(tr, t0, m, dur, vel, { r = Math.random } = {}) { pianoNote(tr.mono(), Math.max(0, t0), mtof(m), dur, vel, r); }

const MODES = { // [ratio, amplitude, decay /s]
  marimba: [[1, 1, 2.6], [3.93, 0.3, 9], [9.2, 0.08, 26]],
  vibes: [[1, 1, 0.9], [4, 0.22, 3.5], [10, 0.05, 10]],
  glock: [[1, 1, 1.5], [2.76, 0.32, 5], [5.4, 0.14, 11], [8.93, 0.06, 20]],
  bell: [[1, 1, 1.0], [2, 0.42, 1.7], [2.76, 0.38, 2.4], [5.4, 0.2, 4.2], [8.93, 0.09, 7.5]],
  celesta: [[1, 1, 2.0], [2, 0.18, 4], [4.02, 0.12, 9], [6.1, 0.04, 16]],
  musicbox: [[1, 1, 1.7], [3.01, 0.22, 5.5], [5.98, 0.1, 12], [8.4, 0.05, 20]],
  xylo: [[1, 1, 5.5], [3.0, 0.4, 16], [6.2, 0.12, 38]],
};
/** Struck bars and bells: a few inharmonic partials, each with its own decay (vibes add a slow tremolo). */
export function mallet(tr, t0, m, dur, vel, { pan = 0, kind = "marimba" } = {}) {
  const f = mtof(m), modes = MODES[kind].filter(([k]) => f * k < 18000), i0 = at(t0), ring = Math.min(3.5, 5 / modes[0][2]);
  const len = Math.round(ring * SR), [gl, gr] = panGains(pan), damp = dur + 0.6;
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR; let v = 0;
    for (const [k, a, d] of modes) v += a * Math.sin(TAU * f * k * t) * Math.exp(-t * d * (1 + (m - 60) / 48));
    const trem = kind === "vibes" ? 1 - 0.25 * (0.5 + 0.5 * Math.sin(TAU * 5.5 * t)) : 1;
    const s = v * vel * trem * Math.min(1, t / 0.0012) * (t < damp ? 1 : Math.exp(-(t - damp) * 6));
    tr.L[i0 + i] += s * gl; tr.R[i0 + i] += s * gr;
  }
}

// ---------------------------------------------------------------- strings and synths

/** Karplus-Strong plucked string (fractional delay, so it stays in tune): guitar, harp, pizzicato bass. */
export function pluck(tr, t0, m, dur, vel, { pan = 0, r = Math.random, t60 = 1.6, bright = 0.55 } = {}) {
  const f = mtof(m), P = SR / f - 0.5, size = Math.ceil(P) + 4, d = new Float32Array(size);
  const gOn = 10 ** (-3 / (t60 * f)), gOff = 10 ** (-3 / (0.08 * f)), a = 0.08 + 0.8 * bright * (0.4 + 0.6 * vel);
  const i0 = at(t0), len = Math.round((Math.min(dur, t60 * 1.3) + 0.1) * SR), exc = Math.round(P), [gl, gr] = panGains(pan);
  let w = 0, lp = 0, dc = 0, dcx = 0;
  const tap = (k) => { let rp = w - k; while (rp < 0) rp += size; const j = Math.floor(rp), fr = rp - j; return d[j % size] * (1 - fr) + d[(j + 1) % size] * fr; };
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    let x = 0; if (i < exc) { lp += a * ((r() * 2 - 1) - lp); x = lp / Math.sqrt(a); }
    const y = x + (i / SR < dur ? gOn : gOff) * 0.5 * (tap(P) + tap(P + 1));
    d[w] = y; w = (w + 1) % size;
    dc = y - dcx + 0.995 * dc; dcx = y; // remove the excitation's DC
    const s = dc * vel * 0.5; tr.L[i0 + i] += s * gl; tr.R[i0 + i] += s * gr;
  }
}

/**
 * An analog-style voice: detuned oscillators spread in stereo, a sine sub, a resonant low-pass with its own envelope,
 * ADSR and delayed vibrato. Pads, strings, brass, synth leads, clarinet and synth bass are presets of this.
 */
export function analog(tr, t0, m, dur, vel, o = {}) {
  const { pan = 0, spread = 0.6, detune = [-11, -4, 4, 11], wave = "saw", cutoff = 1800, envCut = 0, cutDecay = 6, q = 0.8,
    att = 0.01, dec = 0, sus = 1, rel = 0.2, vib = 0, vibDelay = 0.3, vibRate = 5.2, sub = 0, keyTrack = 0.5, drive = 0, r = Math.random } = o;
  const f = mtof(m), n = detune.length, i0 = at(t0), len = Math.round(Math.min(dur + rel * 4, 12) * SR);
  const ph = detune.map(() => r()), inc = detune.map((c) => f * 2 ** (c / 1200) / SR), pg = detune.map((_, v) => panGains(pan + spread * (n > 1 ? (v / (n - 1)) * 2 - 1 : 0)));
  const fl = new SVF(), fr = new SVF(), norm = 1 / Math.sqrt(n), kt = (f / 261.6) ** keyTrack; let sp = r();
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR;
    if ((i & 3) === 0) { const c = cutoff * kt * (1 + envCut * Math.exp(-t * cutDecay)) * (0.6 + 0.4 * vel); fl.set(c, q); fr.set(c, q); }
    const vb = vib ? 2 ** ((vib / 12) * Math.sin(TAU * vibRate * t) * Math.min(1, Math.max(0, (t - vibDelay) / 0.4))) : 1;
    let L = 0, R = 0;
    for (let v = 0; v < n; v++) {
      const dt = inc[v] * vb; let p = ph[v] + dt; if (p >= 1) p -= 1; ph[v] = p; let s;
      if (wave === "saw") s = 2 * p - 1 - blep(p, dt);
      else if (wave === "tri") s = 4 * Math.abs(p - 0.5) - 1;
      else { const w = wave === "pulse" ? 0.3 : 0.5; s = (p < w ? 1 : -1) + blep(p, dt) - blep((p - w + 1) % 1, dt); }
      L += s * pg[v][0]; R += s * pg[v][1];
    }
    if (sub) { sp += f / 2 / SR; if (sp >= 1) sp -= 1; const s = Math.sin(TAU * sp) * sub * Math.sqrt(n); L += s; R += s; }
    let env = t < att ? t / att : dec ? sus + (1 - sus) * Math.exp(-(t - att) * dec) : sus;
    if (t >= dur) env *= Math.exp(-(t - dur) / (rel / 4.6));
    let yl = fl.lp(L * norm), yr = fr.lp(R * norm);
    if (drive) { yl = Math.tanh(yl * drive) / drive; yr = Math.tanh(yr * drive) / drive; }
    tr.L[i0 + i] += yl * env * vel; tr.R[i0 + i] += yr * env * vel;
  }
}
/** Presets of analog() by name. */
export const PATCH = {
  bassoon: { wave: "pulse", detune: [0], spread: 0, cutoff: 850, envCut: 0.6, cutDecay: 10, q: 1.6, att: 0.015, rel: 0.06, vib: 0.06, vibDelay: 0.25, keyTrack: 0.7 },
  tuba: { detune: [-3, 3], spread: 0, cutoff: 380, envCut: 1.5, cutDecay: 9, q: 1, att: 0.012, rel: 0.07, sub: 0.3, keyTrack: 0.4 },
  horn: { detune: [-5, 5], spread: 0.3, cutoff: 900, envCut: 1, cutDecay: 3, q: 0.9, att: 0.06, rel: 0.25, vib: 0.08, vibDelay: 0.3, keyTrack: 0.5 },
  violin: { detune: [-3, 3], spread: 0.2, cutoff: 3600, q: 0.7, att: 0.09, rel: 0.3, vib: 0.22, vibDelay: 0.18, vibRate: 5.8, keyTrack: 0.3 },
  lead: { detune: [-9, 0, 9], spread: 0.5, cutoff: 1500, envCut: 2.5, cutDecay: 6, q: 1.6, att: 0.005, rel: 0.12, keyTrack: 0.5 },
  pulse: { wave: "square", detune: [0], spread: 0, cutoff: 1800, att: 0.002, rel: 0.03, keyTrack: 0.3 },
  chug: { detune: [-7, 7], spread: 0.6, cutoff: 1600, envCut: 1, cutDecay: 25, q: 1, att: 0.002, dec: 12, sus: 0.25, rel: 0.05, drive: 4 },
  pad: { detune: [-14, -6, 0, 6, 14], spread: 0.9, cutoff: 900, envCut: 0.6, cutDecay: 1.2, att: 0.7, rel: 1.2, keyTrack: 0.3 },
  warmpad: { wave: "tri", detune: [-9, -3, 3, 9], spread: 0.9, cutoff: 1400, att: 0.5, rel: 1.4, keyTrack: 0.2 },
  strings: { detune: [-9, -3, 3, 9], spread: 0.8, cutoff: 2200, att: 0.35, rel: 0.8, vib: 0.12, vibDelay: 0.25, vibRate: 5.4, keyTrack: 0.4 },
  brass: { detune: [-6, 6], spread: 0.4, cutoff: 700, envCut: 2.2, cutDecay: 4, q: 1.1, att: 0.04, rel: 0.25, vib: 0.1, vibDelay: 0.35, keyTrack: 0.6 },
  saw: { detune: [-8, 0, 8], spread: 0.5, cutoff: 2600, envCut: 1, cutDecay: 8, att: 0.008, rel: 0.18, keyTrack: 0.5 },
  square: { wave: "square", detune: [-5, 5], spread: 0.3, cutoff: 3200, att: 0.006, rel: 0.15, vib: 0.08, vibDelay: 0.2 },
  clarinet: { wave: "square", detune: [0], spread: 0, cutoff: 1500, q: 0.9, att: 0.025, rel: 0.09, vib: 0.1, vibDelay: 0.18, vibRate: 5.8, keyTrack: 0.8 },
  dream: { wave: "tri", detune: [-4, 4], spread: 0.5, cutoff: 1300, envCut: 0.8, cutDecay: 5, att: 0.012, dec: 2.2, sus: 0.35, rel: 0.9, vib: 0.03, vibDelay: 0.4, vibRate: 4.5, keyTrack: 0.2 },
  dreamlead: { wave: "tri", detune: [-6, 0, 6], spread: 0.4, cutoff: 1500, envCut: 0.5, cutDecay: 3, att: 0.03, dec: 1.2, sus: 0.6, rel: 1.1, vib: 0.06, vibDelay: 0.3, vibRate: 4.8, keyTrack: 0.2 },
  flute: { wave: "tri", detune: [-3, 3], spread: 0.2, cutoff: 3000, att: 0.05, rel: 0.15, vib: 0.14, vibDelay: 0.22 },
  synthbass: { detune: [-4, 4], spread: 0, cutoff: 260, envCut: 4, cutDecay: 10, q: 1.4, att: 0.004, rel: 0.06, sub: 0.6, keyTrack: 0.3, drive: 1.5 },
  stab: { detune: [-10, -3, 3, 10], spread: 0.8, cutoff: 900, envCut: 3, cutDecay: 14, q: 1.2, att: 0.004, dec: 6, sus: 0.25, rel: 0.12 },
};
/** A round sine bass with a little second harmonic, softly saturated. */
export function subBass(tr, t0, m, dur, vel, { drive = 1.6 } = {}) {
  const f = mtof(m), i0 = at(t0), len = Math.round((dur + 0.1) * SR), nrm = Math.tanh(drive); let ph = 0;
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR; ph += f / SR; if (ph >= 1) ph -= 1;
    const env = Math.min(1, t / 0.006) * (t < dur ? 0.78 + 0.22 * Math.exp(-t * 6) : 0.78 * Math.exp(-(t - dur) * 40));
    const s = Math.tanh(drive * (Math.sin(TAU * ph) + 0.28 * Math.sin(2 * TAU * ph))) / nrm * env * vel;
    tr.L[i0 + i] += s; tr.R[i0 + i] += s;
  }
}

/** A whistled tune: a sine that scoops up into the note, a little breath, vibrato once it settles. */
export function whistle(tr, t0, m, dur, vel, { pan = 0.15, r = Math.random } = {}) {
  const f = mtof(m), i0 = at(t0), len = Math.round((dur + 0.12) * SR), [gl, gr] = panGains(pan), bp = new Biquad("bandpass", f, 6); let ph = 0;
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR, scoop = 2 ** (-0.6 * Math.exp(-t * 35) / 12), vb = 2 ** ((0.25 / 12) * Math.sin(TAU * 5.6 * t) * Math.min(1, Math.max(0, (t - 0.12) / 0.25)));
    ph += (f * scoop * vb) / SR; if (ph >= 1) ph -= 1;
    const env = Math.min(1, t / 0.025) * (t < dur ? 1 : Math.exp(-(t - dur) * 30)), s = (Math.sin(TAU * ph) + 0.08 * Math.sin(2 * TAU * ph) + bp.run(r() * 2 - 1) * 0.5) * env * vel;
    tr.L[i0 + i] += s * gl; tr.R[i0 + i] += s * gr;
  }
}
/** A pitched phonk cowbell: two squares a sixth apart through a band-pass, a fast then slower decay, a little drive. */
export function cowbell(tr, t0, m, dur, vel, { pan = 0 } = {}) {
  const f = mtof(m), f2 = f * 1.48, i0 = at(t0), len = Math.round(Math.min(dur + 0.2, 0.7) * SR), [gl, gr] = panGains(pan), bp = new Biquad("bandpass", f * 1.25, 1.2), hp = new Biquad("highpass", 250);
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR, sq = ((t * f) % 1 < 0.5 ? 1 : -1) + ((t * f2) % 1 < 0.5 ? 1 : -1);
    const env = Math.min(1, t / 0.0006) * (0.65 * Math.exp(-t * 28) + 0.35 * Math.exp(-t * 7)) * (t < dur ? 1 : Math.exp(-(t - dur) * 25));
    const s = Math.tanh(1.5 * hp.run(bp.run(sq * 0.5))) * env * vel; tr.L[i0 + i] += s * gl; tr.R[i0 + i] += s * gr;
  }
}
/** An 808: a sine with a punchy pitch drop, held for the note, gliding from the last note, saturated. */
export function bass808(tr, t0, m, dur, vel, { from = null, glide = 0.07, drive = 2.5 } = {}) {
  const f1 = mtof(m), f0 = from == null ? f1 : mtof(from), i0 = at(t0), len = Math.round((dur + 0.12) * SR), nrm = Math.tanh(drive); let ph = 0;
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR, f = (t < glide ? f0 * (f1 / f0) ** (t / glide) : f1) * (1 + 0.5 * Math.exp(-t * 45)); ph += f / SR; if (ph >= 1) ph -= 1;
    const env = Math.min(1, t / 0.003) * Math.exp(-t * 0.5) * (t < dur ? 1 : Math.exp(-(t - dur) * 30)), s = Math.tanh(drive * Math.sin(TAU * ph)) / nrm * env * vel;
    tr.L[i0 + i] += s; tr.R[i0 + i] += s;
  }
}

// ---------------------------------------------------------------- drums

const noiseInto = (tr, t0, secs, vel, pan, fn) => { const i0 = at(t0), len = Math.round(secs * SR), [gl, gr] = panGains(pan); for (let i = 0; i < len && i0 + i < tr.n; i++) { const s = fn(i / SR, i) * vel; tr.L[i0 + i] += s * gl; tr.R[i0 + i] += s * gr; } };
export function kick(tr, t0, vel, { tone = 48, punch = 115, decay = 7, click = 0.35, r = Math.random } = {}) {
  let ph = 0; const hp = new Biquad("highpass", 2500);
  noiseInto(tr, t0, 0.5, vel, 0, (t) => { ph += (tone + punch * Math.exp(-t * 38)) / SR; return Math.tanh(1.7 * Math.sin(TAU * ph) * Math.exp(-t * decay)) + hp.run(r() * 2 - 1) * click * Math.exp(-t * 500); });
}
export function snare(tr, t0, vel, { tone = 190, decay = 15, body = 0.6, pan = 0.05, r = Math.random } = {}) {
  const bp = new Biquad("bandpass", 4200, 0.6), hp = new Biquad("highpass", 1200);
  noiseInto(tr, t0, 0.35, vel, pan, (t) => body * (Math.sin(TAU * tone * t) * 0.7 + Math.sin(TAU * tone * 1.62 * t) * 0.3) * Math.exp(-t * 24) + hp.run(bp.run(r() * 2 - 1)) * 2.2 * Math.exp(-t * decay));
}
export function clap(tr, t0, vel, { pan = -0.05, r = Math.random } = {}) {
  const bp = new Biquad("bandpass", 1300, 1.1);
  noiseInto(tr, t0, 0.4, vel, pan, (t) => { let e = 0; for (const k of [0, 0.011, 0.023]) if (t >= k) e = Math.max(e, Math.exp(-(t - k) * 170)); if (t > 0.03) e = Math.max(e, 0.55 * Math.exp(-(t - 0.03) * 13)); return bp.run(r() * 2 - 1) * 3 * e; });
}
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800].map((f) => f * 1.6);
export function hat(tr, t0, vel, { open = false, pan = 0.3, r = Math.random } = {}) {
  const bp = new Biquad("bandpass", 10000, 0.8), hp = new Biquad("highpass", 7000), d = open ? 6.5 : 55;
  noiseInto(tr, t0, open ? 0.6 : 0.12, vel, pan, (t) => { let m = 0; for (const f of METAL) m += (t * f) % 1 < 0.5 ? 1 : -1; return hp.run(bp.run(m * 0.12 + (r() * 2 - 1) * 0.7)) * Math.exp(-t * d); });
}
export function shaker(tr, t0, vel, { pan = -0.35, r = Math.random } = {}) {
  const hp = new Biquad("highpass", 5500);
  noiseInto(tr, t0, 0.12, vel, pan, (t) => hp.run(r() * 2 - 1) * (t < 0.014 ? t / 0.014 : Math.exp(-(t - 0.014) * 38)));
}
export function woodblock(tr, t0, vel, { f0 = 1000, decay = 45, pan = 0.25, r = Math.random } = {}) {
  const bp = new Biquad("bandpass", f0, 6);
  noiseInto(tr, t0, 0.15, vel, pan, (t) => (Math.sin(TAU * f0 * t) * 0.8 + bp.run(r() * 2 - 1) * 0.6) * Math.exp(-t * decay) * Math.min(1, t / 0.0005));
}
export function snap(tr, t0, vel, { pan = -0.2, r = Math.random } = {}) {
  const bp = new Biquad("bandpass", 2600, 1.5);
  noiseInto(tr, t0, 0.08, vel, pan, (t) => bp.run(r() * 2 - 1) * 4 * Math.exp(-t * 70) * Math.min(1, t / 0.0008));
}
export function rim(tr, t0, vel, { pan = 0.2, r = Math.random } = {}) {
  const bp = new Biquad("bandpass", 2200, 2);
  noiseInto(tr, t0, 0.08, vel, pan, (t) => (Math.sin(TAU * 1750 * t) * 0.6 + bp.run(r() * 2 - 1) * 1.5) * Math.exp(-t * 80));
}
export function tom(tr, t0, vel, { f0 = 110, pan = 0, r = Math.random } = {}) {
  let ph = 0;
  noiseInto(tr, t0, 0.6, vel, pan, (t) => { ph += f0 * (1 + 0.5 * Math.exp(-t * 18)) / SR; return Math.sin(TAU * ph) * Math.exp(-t * 6.5) + (r() * 2 - 1) * 0.15 * Math.exp(-t * 60); });
}
export function crash(tr, t0, vel, { r = Math.random } = {}) {
  const i0 = at(t0), len = Math.round(2.6 * SR), hl = new Biquad("highpass", 4500), hr = new Biquad("highpass", 4500);
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const t = i / SR, e = Math.exp(-t * 1.5) * Math.min(1, t / 0.002) * vel; let m = 0;
    for (const f of METAL) m += (t * f * 2.3) % 1 < 0.5 ? 1 : -1;
    tr.L[i0 + i] += hl.run(r() * 2 - 1 + m * 0.06) * e; tr.R[i0 + i] += hr.run(r() * 2 - 1 + m * 0.06) * e;
  }
}
/** A filtered-noise swell that builds into the next section (ends at t0 + dur). */
export function riser(tr, t0, dur, vel, { r = Math.random } = {}) {
  const i0 = at(t0), len = Math.round(dur * SR), fl = new SVF(), fr = new SVF();
  for (let i = 0; i < len && i0 + i < tr.n; i++) {
    const x = i / len; if ((i & 3) === 0) { const c = 300 * 30 ** x; fl.set(c, 2); fr.set(c, 2); }
    const e = x * x * vel; fl.lp(r() * 2 - 1); fr.lp(r() * 2 - 1);
    tr.L[i0 + i] += fl.bp * e; tr.R[i0 + i] += fr.bp * e;
  }
}
/** Vinyl: soft hiss and sparse crackles. */
export function crackle(tr, r = Math.random) {
  const lp = new Biquad("lowpass", 3500), hp = new Biquad("highpass", 900);
  for (let i = 0; i < tr.n; i++) {
    const pop = r() < 0.0004 ? (r() * 2 - 1) * (0.4 + r()) : 0, s = hp.run(pop * 4 + lp.run(r() * 2 - 1) * 0.08);
    tr.L[i] += s; tr.R[i] += s * 0.9;
  }
}

// ---------------------------------------------------------------- studio

/** Freeverb (Jezar's): 8 damped combs and 4 allpasses per side, stereo-spread; returns the wet signal. */
export function reverb(inL, inR, { size = 0.84, damp = 0.35, predelay = 0.02 } = {}) {
  const k = SR / 44100, COMB = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617], AP = [556, 441, 341, 225], n = inL.length, pd = Math.round(predelay * SR);
  const side = (input, spread) => {
    const out = new Float32Array(n), hp = new Biquad("highpass", 220);
    const combs = COMB.map((c) => ({ b: new Float32Array(Math.round((c + spread) * k)), i: 0, s: 0 })), aps = AP.map((c) => ({ b: new Float32Array(Math.round((c + spread) * k)), i: 0 }));
    for (let j = 0; j < n; j++) {
      const x = hp.run(j >= pd ? input[j - pd] : 0) * 0.015; let y = 0;
      for (const c of combs) { const o = c.b[c.i]; c.s = o * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * size; if (++c.i >= c.b.length) c.i = 0; y += o; }
      for (const a of aps) { const o = a.b[a.i]; a.b[a.i] = y + o * 0.5; if (++a.i >= a.b.length) a.i = 0; y = o - y; }
      out[j] = y;
    }
    return out;
  };
  return [side(inL, 0), side(inR, 23)];
}
/** A tempo-synced ping-pong delay, darker on every repeat; returns the wet signal. */
export function pingPong(inL, inR, time, { feedback = 0.38, tone = 3200 } = {}) {
  const n = inL.length, d = Math.round(time * SR), L = new Float32Array(n), R = new Float32Array(n), fl = new Biquad("lowpass", tone), fr = new Biquad("lowpass", tone);
  for (let i = d; i < n; i++) { L[i] = fl.run((inL[i - d] + inR[i - d]) * 0.5 + R[i - d] * feedback); R[i] = fr.run(L[i - d] * feedback); }
  return [L, R];
}
const rmsOf = (L, R) => { let s = 0; for (let i = 0; i < L.length; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * L.length) || 1e-12); };
/** RMS over the parts of a track that sound (so a part that plays half the time is balanced by how loud it is when it plays). */
export function activeRms(L, R) {
  const B = 2048; let s = 0, c = 0;
  for (let b = 0; b + B <= L.length; b += B) { let e = 0; for (let i = b; i < b + B; i++) e += L[i] * L[i] + R[i] * R[i]; if (e / (2 * B) > 1e-7) { s += e; c += 2 * B; } }
  return c ? Math.sqrt(s / c) : 0;
}
/**
 * Master the mix in place: rumble cut, a dip where the narrator's voice sits (so the music stays under it), optional
 * low-pass (lo-fi), loudness to `rms`, glue compression, a lookahead peak limiter at `ceiling`, then fades.
 */
export function master(L, R, { rms = 0.16, ceiling = 0.89, voicePocket = -2.5, lowpass = 0, fadeIn = 0.25, fadeOut = 0.9 } = {}) {
  const n = L.length, chain = () => [new Biquad("highpass", 32, 0.7), new Biquad("peak", 2800, 0.9, voicePocket), lowpass ? new Biquad("lowpass", lowpass, 0.6) : null];
  const cl = chain(), cr = chain();
  for (let i = 0; i < n; i++) { let a = L[i], b = R[i]; for (let k = 0; k < 3; k++) if (cl[k]) { a = cl[k].run(a); b = cr[k].run(b); } L[i] = a; R[i] = b; }
  const g0 = rms / rmsOf(L, R); for (let i = 0; i < n; i++) { L[i] *= g0; R[i] *= g0; }
  // glue: a slow 2:1 compressor above 1.6x the target level
  const th = rms * 1.6, atk = Math.exp(-1 / (0.012 * SR)), relc = Math.exp(-1 / (0.2 * SR)); let env = 0;
  for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); env = x > env ? atk * env + (1 - atk) * x : relc * env + (1 - relc) * x; const g = env > th ? (th / env) ** 0.5 : 1; L[i] *= g; R[i] *= g; }
  const g1 = rms / rmsOf(L, R); for (let i = 0; i < n; i++) { L[i] *= g1; R[i] *= g1; }
  // limiter: the gain each sample needs, held over a 3 ms lookahead, eased in before a peak and released over 80 ms
  const la = Math.round(0.003 * SR), need = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = Math.max(Math.abs(L[i]), Math.abs(R[i])); need[i] = x > ceiling ? ceiling / x : 1; }
  const g = new Float32Array(n), dq = []; // sliding-window minimum over [i, i + la]
  for (let i = n - 1; i >= 0; i--) { while (dq.length && need[dq[dq.length - 1]] >= need[i]) dq.pop(); dq.push(i); while (dq[0] > i + la) dq.shift(); g[i] = need[dq[0]]; }
  const ac = Math.exp(-1 / (0.0015 * SR)), rc = Math.exp(-1 / (0.08 * SR)); let s = 1;
  for (let i = 0; i < n; i++) { s = g[i] < s ? Math.max(g[i], ac * s + (1 - ac) * g[i]) : rc * s + (1 - rc) * g[i]; L[i] = Math.max(-ceiling, Math.min(ceiling, L[i] * s)); R[i] = Math.max(-ceiling, Math.min(ceiling, R[i] * s)); }
  const fi = fadeIn * SR, fo = fadeOut * SR;
  if (fi || fo) for (let i = 0; i < n; i++) { const f = Math.min(1, fi ? i / fi : 1, fo ? (n - i) / fo : 1); L[i] *= f; R[i] *= f; }
}
