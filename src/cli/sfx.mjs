// Sound effects for story shorts, all synthesised in code (no samples: nothing to credit, no copyright): whooshes for
// swings and cuts, impacts and landings, a grappling hook's clank and rope zip, keyboard clatter, UI blips, a success
// chime, a name-tag pop, a card flick, glass shattering, a bass boom for a big reveal, a riser, and looped ambience
// (rooftop wind, a city hum). A video names them per shot in docs/story.md ("- sfx: whoosh@0.2, impact@0.55") and its
// ambience in docs/audio.md ("## Ambience": "- k11: wind"); blockrig/src/cli/render.mjs mixes them. Found 2026-12-04
// (examples/sekai): narration and one music loop only, the action scene was silent. BlockRig extra.
//
//   npx blockrig sfx              lists them; npx blockrig sfx whoosh   writes out/sfx-whoosh.wav to listen to
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { SR, Biquad, rng, reverb } from "./music-synth.mjs";
import { writeWav } from "./music.mjs";

const TAU = Math.PI * 2, N = (s) => Math.round(s * SR);
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d)); // attack a s, exponential decay d s
const norm = (L, R, peak = 0.9) => { let m = 1e-9; for (let i = 0; i < L.length; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i])); const k = peak / m; for (let i = 0; i < L.length; i++) { L[i] *= k; R[i] *= k; } return [L, R]; };
const wet = (L, R, mix = 0.25, o) => { const [rl, rr] = reverb(L, R, o); for (let i = 0; i < L.length; i++) { L[i] += rl[i] * mix; R[i] += rr[i] * mix; } return [L, R]; };

/** Noise through a band-pass whose centre follows `f(t)`, shaped by `amp(t)`, panned by `pan(t)` (-1..1). */
function sweep(dur, f, amp, { q = 1.2, pan = () => 0, seed = 1 } = {}) {
  const n = N(dur), L = new Float32Array(n), R = new Float32Array(n), r = rng(seed), bp = new Biquad("bandpass", 1000, q);
  for (let i = 0; i < n; i++) {
    const t = i / SR; if (i % 32 === 0) bp.set("bandpass", f(t), q);
    const x = bp.run(r() * 2 - 1) * amp(t), p = (pan(t) + 1) / 2;
    L[i] = x * Math.cos(p * Math.PI / 2); R[i] = x * Math.sin(p * Math.PI / 2);
  }
  return [L, R];
}
/** A pitched thump: a sine gliding from f0 to f1, decaying over `d` s. */
function thump(dur, f0, f1, d, { a = 0.003 } = {}) {
  const n = N(dur), x = new Float32Array(n); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, f = f1 + (f0 - f1) * Math.exp(-t * 18); ph += TAU * f / SR; x[i] = Math.sin(ph) * env(t, a, d); }
  return x;
}
const add = (dst, src, at = 0, g = 1) => { const o = N(at); for (let i = 0; i < src.length && o + i < dst.length; i++) dst[o + i] += src[i] * g; return dst; };
const stereo = (x) => [x, Float32Array.from(x)];
/** Short noise ticks (a key, a click): `count` at the given times, each `len` s, high-passed. */
function ticks(dur, times, { len = 0.012, hp = 2500, seed = 3, gain = () => 1 } = {}) {
  const n = N(dur), L = new Float32Array(n), R = new Float32Array(n), r = rng(seed);
  times.forEach((t0, k) => { const f = new Biquad("highpass", hp * (0.8 + r() * 0.5), 0.9), g = gain(k) * (0.6 + r() * 0.4), pan = (r() - 0.5) * 0.6;
    for (let i = 0; i < N(len); i++) { const x = f.run(r() * 2 - 1) * Math.exp(-i / (SR * len * 0.25)) * g, o = N(t0) + i; if (o < n) { L[o] += x * (1 - pan); R[o] += x * (1 + pan); } } });
  return [L, R];
}
/** A seamless loop: the last `fade` s cross-faded into the start. */
function loop(L, R, fade) {
  const f = N(fade), n = L.length - f, oL = new Float32Array(n), oR = new Float32Array(n);
  for (let i = 0; i < n; i++) { oL[i] = L[i]; oR[i] = R[i]; }
  for (let i = 0; i < f; i++) { const k = i / f; oL[i] = L[i] * k + L[n + i] * (1 - k); oR[i] = R[i] * k + R[n + i] * (1 - k); }
  return [oL, oR];
}

/**
 * Moving air: a swoosh that reads as something passing, not as hiss. Noise through a band-pass that rises from `lo`
 * to `hi` Hz as the thing comes past (at `peak` s) and falls back (a Doppler-like arc), a low-pass at `lp` taking off
 * the "shhh" sibilance, and a low body (`body`) of rumbling air under it. A plain high band-pass sweep (the first
 * version) sounded like "shhttt" (found 2026-12-08, examples/sekai: "change the shhttt sfx").
 */
function air(dur, peak, { lo = 140, hi = 900, lp = 1800, body = 0.6, q = 0.9, pan = () => 0, seed = 1 } = {}) {
  const n = N(dur), L = new Float32Array(n), R = new Float32Array(n), r = rng(seed);
  const bp = new Biquad("bandpass", lo, q), low = new Biquad("lowpass", lp, 0.7), low2 = new Biquad("lowpass", lp, 0.7), bodyLp = new Biquad("lowpass", 220, 0.7);
  for (let i = 0; i < n; i++) {
    const t = i / SR, u = t < peak ? t / peak : 1 - (t - peak) / (dur - peak); // 0 -> 1 at the pass -> 0
    const a = Math.sin((Math.PI / 2) * Math.max(0, u)) ** 2.2;
    if (i % 32 === 0) bp.set("bandpass", lo + (hi - lo) * a, q);
    const w = r() * 2 - 1, x = (bp.run(w) + bodyLp.run(w) * body * 2.5) * a, p = (pan(t) + 1) / 2;
    L[i] = low.run(x * Math.cos(p * Math.PI / 2)); R[i] = low2.run(x * Math.sin(p * Math.PI / 2));
  }
  return [L, R];
}
/** Every effect: make() -> [L, R] at 48 kHz; volume: its level in the mix (narration is 1); loop: ambience. */
export const SFX = {
  whoosh: { volume: 0.6, about: "a body or a rope swinging past: a deep swoosh (0.8 s)", make: () => norm(...wet(...air(0.8, 0.38, { lo: 120, hi: 750, lp: 1500, body: 0.7, pan: (t) => -0.7 + 1.8 * t, seed: 11 }), 0.15)) },
  swish: { volume: 0.4, about: "a quick cut / a fast move: a short soft swoosh (0.35 s)", make: () => norm(...air(0.35, 0.15, { lo: 220, hi: 1100, lp: 2000, body: 0.35, pan: (t) => 0.6 - 3.4 * t, seed: 12 })) },
  impact: { volume: 0.7, about: "a hard hit: low thump and crunch (0.9 s)", make: () => { const L = thump(0.9, 120, 42, 0.22), [nl, nr] = sweep(0.9, () => 700, (t) => env(t, 0.002, 0.05), { q: 0.5, seed: 13 }); for (let i = 0; i < L.length; i++) { nl[i] += L[i]; nr[i] += L[i]; } return norm(...wet(nl, nr, 0.2)); } },
  land: { volume: 0.6, about: "feet hitting a roof: a short thud and scuff (0.5 s)", make: () => { const L = thump(0.5, 95, 55, 0.08), [nl, nr] = sweep(0.5, (t) => 500 - 300 * t, (t) => env(t, 0.003, 0.09), { q: 0.7, seed: 14 }); for (let i = 0; i < L.length; i++) { nl[i] = nl[i] * 0.6 + L[i]; nr[i] = nr[i] * 0.6 + L[i]; } return norm(nl, nr); } },
  boom: { volume: 0.75, about: "a big reveal: sub drop and a long tail (2.2 s)", make: () => { const L = thump(2.2, 70, 28, 0.7, { a: 0.01 }), [nl, nr] = sweep(2.2, (t) => 3000 * Math.exp(-t * 2) + 200, (t) => env(t, 0.005, 0.35) * 0.5, { q: 0.4, seed: 15 }); for (let i = 0; i < L.length; i++) { nl[i] += L[i]; nr[i] += L[i]; } return norm(...wet(nl, nr, 0.35, { size: 0.9 })); } },
  riser: { volume: 0.4, about: "tension building into a cut (1.4 s)", make: () => { const [L, R] = sweep(1.4, (t) => 400 * 2 ** (t * 3.2), (t) => (t / 1.4) ** 2, { q: 3, seed: 16 }); let ph = 0; for (let i = 0; i < L.length; i++) { const t = i / SR; ph += TAU * (220 * 2 ** (t * 1.6)) / SR; const s = Math.sin(ph) * (t / 1.4) ** 3 * 0.25; L[i] += s; R[i] += s; } return norm(L, R); } },
  zip: { volume: 0.45, about: "a rope paying out fast: a flutter of air (0.6 s)", make: () => { const [L, R] = air(0.6, 0.25, { lo: 300, hi: 1300, lp: 2200, body: 0.3, seed: 17 }); for (let i = 0; i < L.length; i++) { const k = 0.6 + 0.4 * Math.sin(TAU * 38 * i / SR); L[i] *= k; R[i] *= k; } return norm(L, R); } },
  hook: { volume: 0.55, about: "a grappling hook fired and biting: clank then rope zip (0.9 s)", make: () => { const n = N(0.9), x = new Float32Array(n); for (const [f, g, d] of [[1210, 1, 0.09], [1873, 0.7, 0.07], [2641, 0.5, 0.05], [3512, 0.3, 0.04]]) for (let i = 0; i < n; i++) { const t = i / SR; x[i] += Math.sin(TAU * f * t) * g * env(t, 0.001, d); } const [L, R] = stereo(x), [zl, zr] = SFX.zip.make(); add(L, zl, 0.12, 0.6); add(R, zr, 0.12, 0.6); return norm(...wet(L, R, 0.15)); } },
  keys: { volume: 0.35, about: "fast typing (1.2 s)", make: () => { const r = rng(18), times = []; for (let t = 0.02; t < 1.15; t += 0.045 + r() * 0.07) times.push(t); return norm(...ticks(1.2, times, { len: 0.018, hp: 1800, gain: (k) => (k % 7 === 6 ? 1.4 : 1) })); } },
  click: { volume: 0.35, about: "one key / mouse click (0.08 s)", make: () => norm(...ticks(0.08, [0.002], { len: 0.02, hp: 1500 })) },
  blip: { volume: 0.3, about: "a UI blip (0.15 s)", make: () => { const n = N(0.15), x = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (1250 + 700 * Math.min(1, t / 0.03)) / SR; x[i] = Math.sin(ph) * env(t, 0.002, 0.04); } return norm(...stereo(x), 0.7); } },
  error: { volume: 0.2, about: "a denied / wrong buzz (0.35 s)", make: () => { const n = N(0.35), x = new Float32Array(n), lp = new Biquad("lowpass", 1400); for (let i = 0; i < n; i++) { const t = i / SR, f = t < 0.16 ? 220 : 165, s = (t * f) % 1 < 0.5 ? 1 : -1; x[i] = lp.run(s) * (t % 0.17 < 0.14 ? 1 : 0) * 0.6; } return norm(...stereo(x), 0.6); } },
  ding: { volume: 0.4, about: "success: a two-note chime (0.9 s)", make: () => { const n = N(0.9), x = new Float32Array(n); for (const [f, at] of [[1318.5, 0], [1760, 0.09]]) for (let i = N(at); i < n; i++) { const t = i / SR - at; x[i] += (Math.sin(TAU * f * t) + 0.3 * Math.sin(TAU * f * 2.76 * t) * Math.exp(-t * 9)) * env(t, 0.002, 0.28); } return norm(...wet(...stereo(x), 0.3)); } },
  pop: { volume: 0.4, about: "something popping up (a name tag) (0.12 s)", make: () => { const n = N(0.12), x = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * (500 + 1400 * (t / 0.12)) / SR; x[i] = Math.sin(ph) * env(t, 0.002, 0.03); } return norm(...stereo(x), 0.8); } },
  card: { volume: 0.45, about: "a card flicked through the air (0.35 s)", make: () => { const [L, R] = air(0.35, 0.12, { lo: 500, hi: 1600, lp: 2600, body: 0.15, pan: (t) => -0.5 + 3 * t, seed: 19 }); for (let i = 0; i < L.length; i++) { const k = 0.5 + 0.5 * Math.sin(TAU * 24 * i / SR); L[i] *= k; R[i] *= k; } const [tl, tr] = ticks(0.35, [0.0], { len: 0.02, hp: 3000 }); add(L, tl, 0, 0.5); add(R, tr, 0, 0.5); return norm(L, R); } },
  glass: { volume: 0.5, about: "glass / a firewall shattering (1.3 s)", make: () => { const r = rng(20), n = N(1.3), L = new Float32Array(n), R = new Float32Array(n); for (let k = 0; k < 70; k++) { const t0 = (r() ** 2) * 0.9, f = 2000 + r() * 7000, d = 0.02 + r() * 0.08, g = (1 - t0) * (0.4 + r() * 0.6), p = r(); for (let i = 0; i < N(d * 5) && N(t0) + i < n; i++) { const t = i / SR, s = Math.sin(TAU * f * t) * Math.exp(-t / d) * g; L[N(t0) + i] += s * (1 - p); R[N(t0) + i] += s * p; } } const [cl, cr] = sweep(1.3, () => 5000, (t) => env(t, 0.002, 0.25) * 0.8, { q: 0.4, seed: 21 }); add(L, cl); add(R, cr); return norm(...wet(L, R, 0.25)); } },
  wind: { volume: 0.1, loop: true, about: "rooftop wind: low gusts of air, no hiss (a 10 s loop)", make: () => { const n = N(11.5), L = new Float32Array(n), R = new Float32Array(n), r = rng(22), f = [new Biquad("lowpass", 300, 0.7), new Biquad("lowpass", 300, 0.7)], g = [new Biquad("bandpass", 300, 0.6), new Biquad("bandpass", 300, 0.6)]; for (let i = 0; i < n; i++) { const t = i / SR, gust = 0.5 + 0.35 * Math.sin(TAU * t / 5.75 + 1) + 0.15 * Math.sin(TAU * t * 0.9); if (i % 64 === 0) for (const b of g) b.set("bandpass", 220 + 160 * gust, 0.6); const p = 0.5 + 0.2 * Math.sin(TAU * t / 11.5); for (let c = 0; c < 2; c++) { const w = r() * 2 - 1, x = (f[c].run(w) * 2.2 + g[c].run(w) * 0.8) * gust; (c ? R : L)[i] = x * (c ? p : 1 - p) * 2; } } return norm(...loop(L, R, 1.5), 0.6); } },
  city: { volume: 0.09, loop: true, about: "a city at a distance: low traffic hum and swells (a 10 s loop)", make: () => { const n = N(11.5), L = new Float32Array(n), R = new Float32Array(n), r = rng(23), lp = new Biquad("lowpass", 260, 0.6), lp2 = new Biquad("lowpass", 260, 0.6); let b1 = 0, b2 = 0; for (let i = 0; i < n; i++) { const t = i / SR; b1 = b1 * 0.995 + (r() * 2 - 1) * 0.05; b2 = b2 * 0.995 + (r() * 2 - 1) * 0.05; const sw = 0.7 + 0.3 * Math.sin(TAU * t / 3.83) * Math.sin(TAU * t / 5.75); L[i] = lp.run(b1) * sw; R[i] = lp2.run(b2) * sw; } return norm(...loop(L, R, 1.5), 0.6); } },
};
export const SFX_NAMES = Object.keys(SFX);

/** The effects' version: this file's own hash (a changed sound is made again). */
export const sfxVersion = () => crypto.createHash("sha1").update(fs.readFileSync(new URL(import.meta.url))).digest("hex").slice(0, 12);

/** The effects' wav files (assets/audio/sfx/<name>.wav), made the first time they are needed (again when a sound
 *  changed). Returns name -> path. */
export function ensureSfx(names, dir = "assets/audio/sfx") {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = path.join(dir, "version.json"), v = sfxVersion();
  if ((fs.existsSync(stamp) ? fs.readFileSync(stamp, "utf8") : "") !== v) { for (const f of fs.readdirSync(dir)) if (f.endsWith(".wav")) fs.rmSync(path.join(dir, f)); fs.writeFileSync(stamp, v); }
  const out = {};
  for (const n of new Set(names)) {
    if (!SFX[n]) throw new Error(`unknown sound effect "${n}" (${SFX_NAMES.join(", ")})`);
    const f = path.join(dir, `${n}.wav`);
    if (!fs.existsSync(f)) writeWav(f, SFX[n].make());
    out[n] = f;
  }
  return out;
}

/**
 * A shot's "sfx:" line -> cues: "whoosh@0.2, impact@0.55 x0.8, keys@1.2s" = name, when (a fraction of the shot, or
 * seconds with "s"), and an optional volume scale. Unknown names are reported by the story check.
 * @returns {{ name: string, at: number, seconds: boolean, gain: number }[]}
 */
export function parseSfx(line) {
  return String(line ?? "").split(",").map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = /^([\w-]+)(?:@([\d.]+)(s?))?(?:\s*x\s*([\d.]+))?$/.exec(p);
    return m ? { name: m[1], at: m[2] ? Number(m[2]) : 0, seconds: m[3] === "s", gain: m[4] ? Number(m[4]) : 1 } : { name: p, at: 0, seconds: false, gain: 1, bad: true };
  });
}

/** Every cue in the video: { name, at (seconds from the start), gain }. `shots`: { id, start, end } in frames. */
export function sfxCues(story, shots, fps) {
  const out = [];
  for (const s of shots) {
    const entry = story.shots.find((x) => x.id === s.id); if (!entry?.sfx) continue;
    const t0 = s.start / fps, dur = (s.end - s.start) / fps;
    for (const c of parseSfx(entry.sfx)) if (SFX[c.name]) out.push({ name: c.name, at: t0 + (c.seconds ? c.at : c.at * dur), gain: c.gain });
  }
  return out;
}

/** The ambience beds as { name, from, to, volume? } in seconds: each from its shot's start to the next bed ("none" ends one). */
export function ambienceSections(story, shots, fps, total) {
  const at = (id) => { const s = shots.find((x) => x.id === id); return s ? s.start / fps : null; };
  const list = (story.ambience ?? []).map((a) => ({ ...a, from: at(a.fromShot) })).filter((a) => a.from != null).sort((a, b) => a.from - b.from);
  return list.map((a, i) => ({ ...a, to: list[i + 1]?.from ?? total })).filter((a) => a.name !== "none" && SFX[a.name] && a.to > a.from);
}

// the command line: list, or write one to out/ to listen to
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"))) {
  const name = process.argv[2];
  if (!name) for (const [k, v] of Object.entries(SFX)) console.log(`${k.padEnd(8)} ${v.loop ? "(loop) " : ""}${v.about}`);
  else { fs.mkdirSync("out", { recursive: true }); writeWav(`out/sfx-${name}.wav`, SFX[name].make()); console.log(`out/sfx-${name}.wav`); }
}
