// The scored music themes (src/cli/music-score.mjs: the Earworm blueprint's ten 8-bar loops, chords and arpeggios from
// scribbletune, played by blockrig's synths). Nobody can listen in a test, so these pin what can be measured: the
// written hooks and chords are played as written, the parts around the hook stay on the chord and out of its way, the
// loop is exactly 8 bars, joins seamlessly, is clean stereo at a steady loudness, and the same seed gives the same loop.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { score, parseChord, loopSeconds, familyOf, SCORE_THEMES, SCORE_ABOUT, MIX_VERSIONS } from "../src/cli/music-score.mjs";
import { compose, loopOf, repeatLoop, scored, writeWav, THEME_NAMES } from "../src/cli/music.mjs";
import { noteMidi } from "../src/cli/music-synth.mjs";

const SR = 48000;
// the blueprint's keys, tempos (loop lengths) and harmony
const BLUEPRINT = {
  happy: [15.48, "C G Am7 Fmaj7 C G Am7 Fmaj7"], cyber: [17.78, "Em Cmaj7 G D Em Cmaj7 G D"], chill: [24.0, "Gm7 C9 Fmaj7 Dm9 Gm7 C9 Fmaj7 Dm9"],
  sad: [26.67, "Am9 Fmaj7 C G Am9 Fmaj7 C G"], triumph: [16.27, "D A/C# Bm G D A/C# G A"], heartfelt: [21.33, "Gadd9 Bm7 Cmaj7 D Gadd9 Bm7 Cmaj7 D"],
  mystery: [19.2, "Dm Gm Dm Bb7 Dm Gm Dm A7b9"], suspense: [16.0, "Cm CmMaj7 Cm7 Cm6 Cm CmMaj7 Cm7 Cm6"], action: [13.52, "Em G Am Bm Em G Am B7"],
  comedy: [16.0, "C A7 Dm7 G7 C A7 Dm7 G7"],
};
// the "In This Town" family: one tune (84 bpm, slowed) in mood variants
const TOWN = "Dbmaj7 Amadd9 Fmaj7 Amaj7 Dbmaj7 Amadd9 Fmaj7 Amaj7", SLOWED = { town: 2 ** (-3 / 12), "town-tense": 0.78, "town-sad": 0.75, "town-happy": 0.94, "town-funny": 1, "town-hype": 0.9, "town-memory": 0.8 };
for (const [t, k] of Object.entries(SLOWED)) BLUEPRINT[t] = [(8 * 4 * 60) / 111.5 / k, TOWN];
// the "Lullaby" family: a 3/4 waltz at 111 bpm
for (const [t, k] of Object.entries({ lullaby: 1, "lullaby-sad": 2 ** (-2 / 12), "lullaby-dream": 2 ** (-3 / 12), "lullaby-memory": 0.8 })) BLUEPRINT[t] = [(8 * 3 * 60) / 111 / k, "F#m B7/D# Gmaj7 Gmaj7 Gm9 D/F# E7 D#m7b5"];
const rms = (L, R) => { let s = 0; for (let i = 0; i < L.length; i++) s += L[i] * L[i] + R[i] * R[i]; return Math.sqrt(s / (2 * L.length)); };
const sorted = (a) => [...a].sort((x, y) => x - y);
// one render per theme (with its note log), shared by the tests below
const renders = Object.fromEntries(SCORE_THEMES.map((t) => { const notes = []; return [t, { out: score(t, 1, { notes }), notes }]; }));

test("music: the town variants share one tune: the same written hook, slowed like a slowed edit", () => {
  const hookOf = (t) => renders[t].notes.filter((n) => n.role === "hook").sort((a, b) => a.t - b.t).map((n) => n.m % 12);
  for (const t of Object.keys(SLOWED)) {
    assert.deepEqual(hookOf(t), hookOf("town"), `${t} plays the town tune`);
    assert.equal(familyOf(t), "town");
  }
  assert.equal(familyOf("happy"), "happy");
  assert.ok(loopSeconds("town-sad") > loopSeconds("town") && loopSeconds("town") > loopSeconds("town-funny"), "slower is longer");
});

test("music: quirky-arp-dream (the classic quirky-arp on soft piano and dream synths) is the default", async () => {
  const { DEFAULT_MUSIC } = await import("../src/voice/index.js");
  assert.equal(DEFAULT_MUSIC, "quirky-arp-dream");
  for (const t of ["quirky-arp", "quirky-arp-dream"]) { assert.ok(THEME_NAMES.includes(t)); assert.equal(scored(t), null); }
  const [L, R] = compose("quirky-arp-dream", 2, 1); assert.equal(L.length, 2 * SR); assert.equal(R.length, 2 * SR);
  assert.ok(L.some((v) => v !== 0)); assert.ok(L.every((v) => Math.abs(v) <= 0.96));
  assert.equal(compose("quirky-arp", 2, 1).length, 2 * SR, "the classic stays");
});

test("music: the ten blueprint themes, each with a hook-forward and an underscore version", () => {
  assert.deepEqual(sorted(SCORE_THEMES.map(String)), sorted(Object.keys(BLUEPRINT)));
  assert.deepEqual(MIX_VERSIONS, ["voice", "hook", "bed"]);
  for (const t of SCORE_THEMES) {
    for (const v of [t, `${t}-hook`, `${t}-bed`]) assert.ok(THEME_NAMES.includes(v), v);
    assert.deepEqual(scored(`${t}-bed`), { theme: t, mix: "bed" });
    assert.ok(SCORE_ABOUT[t].length > 20, t);
    assert.ok(Math.abs(loopSeconds(t) - BLUEPRINT[t][0]) < 0.01, `${t}: ${loopSeconds(t)} s`);
  }
  for (const t of ["story", "quirky-arp", "goofy-piano"]) { assert.ok(THEME_NAMES.includes(t), t); assert.equal(scored(t), null); assert.equal(loopOf(t), null); }
  assert.throws(() => compose("nope", 2), /unknown theme nope/);
  assert.throws(() => score("happy", 1, { mix: "loud" }), /mix "loud"/);
});

test("music: chord symbols are read with scribbletune, slash chords put the slash note in the bass", () => {
  const pcs = (s) => sorted(parseChord(s).pcs);
  assert.deepEqual(pcs("C"), [0, 4, 7]); assert.deepEqual(pcs("Am7"), [0, 4, 7, 9]); assert.deepEqual(pcs("C9"), [0, 2, 4, 7, 10]);
  assert.deepEqual(pcs("Gadd9"), [2, 7, 9, 11]); assert.deepEqual(pcs("A7b9"), [1, 4, 7, 9, 10]); assert.deepEqual(pcs("CmMaj7"), [0, 3, 7, 11]);
  assert.deepEqual(pcs("Cm6"), [0, 3, 7, 9]); assert.deepEqual(pcs("Dm9"), [0, 2, 4, 5, 9]);
  const ac = parseChord("A/C#"); assert.equal(ac.root % 12, 1); assert.equal(ac.fifth, 4, "A/C#'s fifth is E"); assert.deepEqual(sorted(ac.pcs), [1, 4, 9]);
  assert.ok(ac.root >= 36 && ac.root < 48);
  assert.throws(() => parseChord("Cfoo"), /can't read the chord "Cfoo"/);
});

test("music: the hook is played as written, and everything around it is on the bar's chord and out of its way", () => {
  for (const t of SCORE_THEMES) {
    const { notes } = renders[t], barSec = loopSeconds(t) / 8, chords = BLUEPRINT[t][1].split(" ").map(parseChord);
    const barOf = (n) => Math.min(7, Math.floor((n.t + 0.03) / barSec));
    const hook = notes.filter((n) => n.role === "hook");
    assert.ok(hook.length >= 16, `${t}: ${hook.length} hook notes`);
    for (let b = 0; b < 8; b++) assert.ok(hook.some((n) => barOf(n) === b), `${t}: the hook plays in bar ${b + 1}`);
    // pads, comping, arpeggios, chugs and the countervoice use only the chord's notes
    const off = notes.filter((n) => ["pad", "comp", "arp", "chug", "counter"].includes(n.role) && !chords[barOf(n)].pcs.includes(n.m % 12) && !(n.role === "chug" && n.m % 12 === (chords[barOf(n)].root + 7) % 12));
    assert.deepEqual(off.map((n) => `${n.role} bar ${barOf(n) + 1} ${n.m}`), [], `${t}: off-chord accompaniment`);
    // the bass plays the chord's root on each bar's downbeat (the slash note for A/C#), unless it holds a pedal
    const pedal = new Set(notes.filter((n) => n.role === "bass").map((n) => n.m)).size === 1;
    if (!pedal) for (let b = 0; b < 8; b++) {
      const first = notes.filter((n) => n.role === "bass" && barOf(n) === b).sort((x, y) => x.t - y.t)[0];
      if (first && Math.abs(first.t - b * barSec) < 0.06) assert.equal(first.m % 12, chords[b].root % 12, `${t} bar ${b + 1}: bass ${first.m}`);
    }
    // the countervoice answers in the gaps: it never starts while a hook note sounds
    for (const c of notes.filter((n) => n.role === "counter")) assert.ok(!hook.some((h) => c.t > h.t + 0.01 && c.t < h.t + h.dur - 0.02), `${t}: counter at ${c.t.toFixed(2)} s over the hook`);
    assert.ok(notes.every((n) => Number.isFinite(n.t) && n.t >= 0 && n.dur > 0 && n.vel > 0 && n.vel <= 1.3), `${t}: sane notes`);
  }
  // happy's hook, note for note: bar 1 C5 C5 E5 G5 E5, and the turnaround's B4 pickup resolving to bar 1's C5
  const happy = renders.happy.notes.filter((n) => n.role === "hook").sort((a, b) => a.t - b.t);
  assert.deepEqual(happy.slice(0, 5).map((n) => n.m), ["C5", "C5", "E5", "G5", "E5"].map(noteMidi));
  assert.equal(happy.at(-1).m, noteMidi("B4"));
  // mystery ends on A7b9's C# and the bass walks (passing notes) while the hook stays on the written notes
  assert.equal(renders.mystery.notes.filter((n) => n.role === "hook").sort((a, b) => a.t - b.t).at(-1).m % 12, 1);
});

test("music: every loop is exactly 8 bars of clean stereo at a steady loudness, and joins without a click", () => {
  for (const t of SCORE_THEMES) {
    const [L, R] = renders[t].out, n = L.length;
    assert.ok(Math.abs(n - loopSeconds(t) * SR) <= 1, `${t}: 8 bars`); assert.equal(R.length, n);
    let peak = 0, side = 0, mid = 0;
    for (let i = 0; i < n; i++) { assert.ok(Number.isFinite(L[i] + R[i])); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); side += (L[i] - R[i]) ** 2; mid += (L[i] + R[i]) ** 2; }
    assert.ok(peak <= 0.891, `${t} peak ${peak}`);
    const db = 20 * Math.log10(rms(L, R)); assert.ok(db > -20 && db < -12, `${t} loudness ${db.toFixed(1)} dB`);
    const width = Math.sqrt(side / mid); assert.ok(width > 0.03 && width < 0.8, `${t} stereo width ${width}`);
    // the seam (end -> start): the jump across it no bigger than the steps just before it
    // (a downbeat may start loud: triumph's crash; what matters is that the waveform does not break at the join)
    const step = (c, a, b) => { let m = 0; for (let i = c + a; i < c + b; i++) m = Math.max(m, Math.abs(L[(i + 1 + n) % n] - L[(i + n) % n]), Math.abs(R[(i + 1 + n) % n] - R[(i + n) % n])); return m; };
    const join = Math.max(Math.abs(L[0] - L[n - 1]), Math.abs(R[0] - R[n - 1]));
    assert.ok(join <= Math.max(step(0, -48, -1), step(0, 1, 48)) * 1.5 + 0.01, `${t}: the join jumps ${join} (around it ${step(0, -48, -1)}, ${step(0, 1, 48)})`);
  }
});

test("music: the mixes (voice-safe, hook-forward, underscore) and seeds", () => {
  const hookNotes = (mix) => { const notes = []; score("happy", 1, { notes, mix }); return notes.filter((n) => n.role === "hook" || n.role === "counter").length; };
  assert.equal(hookNotes("bed"), 0, "the underscore has no tune");
  assert.ok(hookNotes("hook") > 30);
  // hook-forward is the same notes with the tune louder than the voice-safe mix
  const v = renders.chill.out, h = score("chill", 1, { mix: "hook" });
  assert.notDeepEqual(h[0].slice(0, 48000), v[0].slice(0, 48000));
  const a = renders.cyber.out[0], b = score("cyber", 1)[0], c = score("cyber", 2)[0];
  assert.ok(a.every((x, i) => x === b[i]), "same seed, same loop");
  assert.ok(a.some((x, i) => x !== c[i]), "another seed, another take");
});

test("music: compose repeats the loop with short fades, and writeWav writes stereo or mono", () => {
  const loop = loopOf("cyber", 1), [a] = compose("cyber", 40, 1), k = loop[0].length;
  assert.equal(a.length, 40 * SR); assert.ok(a[0] === 0, "fades in"); assert.equal(a[k + 5000], loop[0][5000]);
  assert.equal(repeatLoop(loop, 3)[0].length, 3 * SR);
  assert.equal(loopOf("cyber-bed", 1)[0].length, k);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "blockrig-music-"));
  writeWav(path.join(dir, "s.wav"), repeatLoop(loop, 1.5)); writeWav(path.join(dir, "m.wav"), compose("story", 1.5, 1));
  const s = fs.readFileSync(path.join(dir, "s.wav")), m = fs.readFileSync(path.join(dir, "m.wav"));
  assert.equal(s.readUInt16LE(22), 2); assert.equal(s.readUInt32LE(40), 1.5 * SR * 4);
  assert.equal(m.readUInt16LE(22), 1); assert.equal(m.readUInt32LE(40), 1.5 * SR * 2);
});
