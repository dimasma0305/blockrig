// Scored background music: ten earworm loops, plus two song families (one tune in mood variants each: "In This Town",
// dreamcore, and "Lullaby", a 3/4 waltz), (the "Ultimate Earworm" blueprint v2: keys, tempos, harmony and hooks),
// arranged with the sounds viewers already know from viral Roblox story shorts, and played by blockrig's own synths
// (music-synth.mjs). Original music, nothing to credit.
//
// Each theme is one 8-bar loop (13-27 s) that repeats under its section: bars 1-2 introduce the hook, 3-4 reinforce
// it, 5-6 contrast (the arrangement thins or lifts), 7-8 recall it and turn around (a fill, and a pickup note that leads
// back into bar 1). The hook is written out note by note; scribbletune (https://github.com/scribbletune/scribbletune)
// reads the chord symbols (chord: Am7, C9, Gadd9, A7b9, CmMaj7...), and writes the arpeggios (arp) and every
// accompaniment and drum rhythm (clip: x = hit, - = rest, _ = hold, accents, "sizzle" hi-hat dynamics).
//
// Familiar on purpose: the timbres and grooves of the quirky, sneaky, sad and phonk tracks under viral Roblox shorts
// (ukulele and a whistled answer, bassoon and tuba oom-pah with woodblock, tiptoe pizzicato with finger snaps, a music
// box over a ticking clock, a phonk cowbell over an 808, the "sad violin") with our own melodies and progressions.
//
// Mix versions: "voice" (the default: the hook a little back and a deeper dip where the narrator's voice sits),
// "hook" (hook-forward, for shots with no narration) and "bed" (underscore only: no hook, no countervoice).
//
//   score(theme, seed, { mix }) -> [left, right] Float32Arrays, 48 kHz, exactly 8 bars: a seamless loop.
import { chord as stChord, arp as stArp, clip } from "scribbletune";
import * as S from "./music-synth.mjs";

const { SR } = S, TPQ = 128, BARS = 8; // scribbletune counts 128 ticks to a quarter note
let BAR = TPQ * 4; // ticks in a bar: the theme's `meter` (beats per bar, 4 unless a theme says 3), set by score()

/**
 * The themes. chords: one symbol per bar. hook: onsets and durations in beats (0 = beat 1), one line of notes per bar
 * ("-" = rest at that onset). counter: the countervoice that answers in the hook's gaps. comp / bass / drums: an
 * instrument and a one-bar scribbletune pattern. contrast: what changes in bars 5-6.
 */
const THEMES = {
  happy: {
    title: "Pocket Sunshine", about: "bouncy marimba hook, ukulele strums, a whistled answer, claps and snaps",
    bpm: 124, key: "C", swing: 0.12, chords: "C G Am7 Fmaj7 C G Am7 Fmaj7",
    hook: { inst: "marimba", sparkle: "celesta", on: [0, 0.5, 1.25, 2, 2.75, 3.5], dur: [0.38, 0.35, 0.55, 0.55, 0.55, 0.3], bars: [
      "C5 C5 E5 G5 E5 -", "D5 D5 B4 G4 B4 -", "C5 C5 E5 G5 E5 -", "C5 C5 A4 F4 A4 -", "G4 G4 E5 D5 C5 -", "B4 B4 D5 G5 D5 -", "C5 C5 E5 G5 E5 -", "C5 C5 A4 G4 - B4"] },
    counter: { inst: "whistle", oct: 0 },
    comp: { inst: "uke", pattern: "x-xx-xx-", strum: 0.014, oct: 4, vel: 0.7 },
    bass: { inst: "pizz", pattern: "x-x-x-x-", notes: [0, 7] },
    drums: { kick: "x-------x-------", clap: "----x-------x---", snap: "--x---x---x---x-", shaker: "xxxxxxxxxxxxxxxx" },
    contrast: { drop: ["kick", "bass"] }, fill: "clap",
  },
  cyber: {
    title: "Ghost in the Circuit", about: "filtered saw hook, gated bass, dark pad, chip blips answering, four-on-the-floor",
    bpm: 108, key: "E", chords: "Em Cmaj7 G D Em Cmaj7 G D",
    hook: { inst: "lead", on: [0, 0.75, 1.5, 2.5, 3.25, 3.75], dur: [0.4, 0.35, 0.55, 0.45, 0.35, 0.17], bars: [
      "E4 E4 B4 G4 F#4 -", "E4 E4 C5 B4 G4 -", "E4 E4 B4 G4 F#4 -", "F#4 F#4 A4 D5 C5 -", "E4 E4 B4 A4 G4 -", "G4 G4 E5 C5 B4 -", "E4 E4 B4 G4 F#4 -", "F#4 F#4 A4 F#4 - D#4"] },
    counter: { inst: "pulse", oct: 12 }, delay: 0.3,
    pad: { inst: "pad", oct: 4 }, bass: { inst: "synthbass", pattern: "x-x-x-x-x-x-x-x-", subdiv: "16n", notes: [0, 0, 12, 0], gate: 0.5 },
    drums: { kick: "x---x---x---x---", clap: "----x-------x---", ohat: "--x---x---x---x-", hat: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["kick", "clap"] }, fill: "snare", sidechain: 0.45,
  },
  chill: {
    title: "Cloudside", about: "lo-fi: vibraphone hook over swung Rhodes ninth chords, boom-bap drums, vinyl crackle",
    bpm: 80, key: "F", swing: 0.28, chords: "Gm7 C9 Fmaj7 Dm9 Gm7 C9 Fmaj7 Dm9",
    hook: { inst: "vibes", on: [0, 0.75, 1.5, 3, 3.5], dur: [0.6, 0.45, 0.85, 0.42, 0.3], bars: [
      "D5 F5 D5 A4 -", "E5 G5 E5 D5 -", "D5 F5 D5 A4 -", "C5 E5 C5 A4 -", "Bb4 D5 F5 G5 -", "E5 G5 E5 Bb4 -", "D5 F5 D5 A4 -", "C5 E5 C5 - C#5"] },
    comp: { inst: "epiano", pattern: "x______-x__x____", subdiv: "16n", oct: 4, vel: 0.7 },
    bass: { inst: "sub", pattern: "x--x--x-", notes: [0, 0, 7] },
    drums: { kick: "x------x--x-----", snare: "----x-------x---", hat: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["kick", "snare"] }, fill: "rim", sidechain: 0.12, crackle: true, lowpass: 7500,
  },
  sad: {
    title: "One Last Message", about: "felt piano hook, broken chords, low strings and the sad violin answering",
    bpm: 72, key: "A", chords: "Am9 Fmaj7 C G Am9 Fmaj7 C G",
    hook: { inst: "piano", vel: 0.75, on: [0, 0.75, 1.5, 2.75, 3.5], dur: [0.65, 0.55, 1.05, 0.55, 0.33], bars: [
      "E5 E5 C5 B4 A4", "E5 E5 C5 A4 -", "E5 E5 C5 B4 A4", "D5 D5 B4 G4 -", "A4 A4 E5 D5 -", "C5 C5 A4 G4 -", "E5 E5 C5 B4 A4", "D5 D5 B4 - D#5"] },
    counter: { inst: "violin", oct: 0, sustain: true },
    pad: { inst: "strings", oct: 3 }, arp: { inst: "piano", count: 4, order: "0121", pattern: "xxxxxxxx", subdiv: "8n", oct: 3, vel: 0.4 },
    bass: { inst: "sub", pattern: "x_______", notes: [0] }, reverb: { size: 0.9, wet: 1.4 },
  },
  triumph: {
    title: "Level Unlocked", about: "French horn fanfare, string stabs, toms and a march snare, glockenspiel sparkle",
    bpm: 118, key: "D", chords: "D A/C# Bm G D A/C# G A",
    hook: { inst: "horn", sparkle: "glock", on: [0, 0.5, 1, 2.25, 3, 3.5], dur: [0.4, 0.4, 0.8, 0.6, 0.42, 0.3], bars: [
      "D5 D5 A5 F#5 E5 -", "E5 E5 A5 C#5 E5 -", "D5 D5 A5 F#5 E5 -", "D5 D5 G5 B4 D5 -", "F#5 F#5 B5 A5 F#5 -", "E5 E5 A5 C#5 E5 -", "D5 D5 A5 G5 F#5 -", "E5 E5 A5 E5 - C#5"] },
    hookOct: -12, pad: { inst: "strings", oct: 4 }, comp: { inst: "stab", pattern: "x--x--x-", oct: 4, vel: 0.6 },
    bass: { inst: "tuba", pattern: "x-x-x-x-", notes: [0, 0, 7, 0] },
    drums: { kick: "x-------x-------", snare: "----x-------x-xx", tom: "x-------x---x---", hat: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["snare", "hat"] }, fill: "tom", crash: true, sidechain: 0.12,
  },
  heartfelt: {
    title: "Still Here", about: "celesta hook, fingerpicked nylon guitar, soft bass and strings, room for dialogue",
    bpm: 90, key: "G", chords: "Gadd9 Bm7 Cmaj7 D Gadd9 Bm7 Cmaj7 D",
    hook: { inst: "celesta", on: [0, 1, 1.5, 2.75, 3.5], dur: [0.65, 0.35, 0.85, 0.7, 0.3], bars: [
      "B4 B4 D5 A4 -", "B4 B4 F#5 D5 -", "B4 B4 D5 A4 -", "A4 A4 D5 F#4 -", "G4 G4 E5 D5 -", "B4 B4 F#5 D5 -", "B4 B4 D5 A4 -", "A4 A4 D5 - A4"] },
    pad: { inst: "warmpad", oct: 4 }, arp: { inst: "nylon", count: 4, order: "0121", pattern: "xxxxxxxx", subdiv: "8n", oct: 3, vel: 0.6 },
    bass: { inst: "sub", pattern: "x___x_x_", notes: [0, 0, 7] },
    drums: { kick: "x-------x-------", shaker: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["kick"] },
  },
  mystery: {
    title: "Something Is Off", about: "sneaky tiptoe: pizzicato hook, walking pizzicato bass, woodblocks, finger snaps",
    bpm: 100, key: "D", swing: 0.1, chords: "Dm Gm Dm Bb7 Dm Gm Dm A7b9",
    hook: { inst: "pizzhi", on: [0, 0.5, 1.25, 1.75, 2.5, 3.5], dur: [0.26, 0.28, 0.32, 0.32, 0.65, 0.24], bars: [
      "D5 F5 E5 Eb5 D5 -", "D5 G5 F5 E5 D5 -", "D5 F5 E5 Eb5 D5 -", "Bb4 D5 Ab5 G5 F5 -", "A4 D5 F5 E5 Eb5 -", "D5 G5 F5 E5 D5 -", "D5 F5 E5 Eb5 D5 -", "E5 G5 F5 E5 C#5 C#5"] },
    counter: { inst: "celesta", oct: 12 },
    pad: { inst: "warmpad", oct: 3, vel: 0.5 }, bass: { inst: "pizz", pattern: "x-x-x-x-", walk: true },
    drums: { kick: "x-------x-------", woodblock: "--x---x---x--xx-", snap: "----x-------x---" },
    contrast: { drop: ["woodblock"] }, fill: "woodblock",
  },
  suspense: {
    title: "The Countdown", about: "a music box over a ticking clock, a quiet square pulse, low pedal and a falling string line",
    bpm: 120, key: "C", chords: "Cm CmMaj7 Cm7 Cm6 Cm CmMaj7 Cm7 Cm6",
    hook: { inst: "musicbox", on: [0, 0.75, 1.5, 2.25, 3, 3.5], dur: [0.2, 0.2, 0.2, 0.2, 0.4, 0.24], bars: [
      "C5 G4 C5 Db5 C5 -", "C5 G4 C5 B4 G4 -", "C5 G4 C5 Db5 C5 -", "C5 G4 A4 Ab4 G4 -", "C5 G4 C5 Db5 C5 -", "C5 G4 C5 B4 G4 -", "C5 G4 C5 Eb5 Db5 -", "C5 G4 A4 Ab4 - B4"] },
    pad: { inst: "strings", oct: 4, vel: 0.6 }, pulse: { inst: "pulse", pattern: "xxxxxxxx", note: "C3", vel: 0.5 },
    bass: { inst: "sub", pattern: "x_______", notes: [0], pedal: true },
    drums: { kick: "x--x------------", tick: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["pulse"] }, fill: "tick",
  },
  action: {
    title: "Overclock", about: "phonk: cowbell riff, distorted 808, power-chord chugs, hard drums with hi-hat rolls",
    bpm: 142, key: "E", chords: "Em G Am Bm Em G Am B7",
    hook: { inst: "cowbell", on: [0, 0.25, 0.75, 1.5, 2.25, 2.5, 3.5], dur: [0.21, 0.21, 0.4, 0.4, 0.19, 0.55, 0.3], bars: [
      "E4 E4 G4 A4 Bb4 B4 G4", "G4 G4 B4 D5 C5 B4 G4", "E4 E4 G4 A4 Bb4 B4 G4", "F#4 F#4 B4 D5 C#5 B4 F#4", "E4 E4 B4 E5 D5 B4 G4", "G4 G4 B4 D5 C5 B4 G4", "E4 E4 G4 A4 Bb4 B4 G4", "F#4 F#4 B4 A4 F#4 E4 D#4"] },
    hookOct: 12, chug: { pattern: "x-x-xx-x-x-xx-x-", vel: 0.7 },
    bass: { inst: "808", pattern: "x_____x___x_____", subdiv: "16n", notes: [0, 0, 12] },
    drums: { kick: "x-----x---x-----", clap: "----x-------x---", hat: "xxxxxxxxxxxxxxxx" },
    contrast: { drop: ["chug"] }, fill: "hatroll", sidechain: 0.2,
  },
  comedy: {
    title: "Certified Goofball", about: "bassoon hook, tuba oom-pah, piano offbeats, woodblock, a xylophone answering",
    bpm: 120, key: "C", swing: 0.15, chords: "C A7 Dm7 G7 C A7 Dm7 G7",
    hook: { inst: "bassoon", on: [0, 0.5, 1.25, 2.5, 2.75, 3, 3.5], dur: [0.2, 0.24, 0.25, 0.22, 0.18, 0.34, 0.24], bars: [
      "C5 E5 C5 G4 Ab4 G4 -", "C#5 E5 C#5 A4 Bb4 A4 -", "C5 E5 C5 G4 Ab4 G4 -", "B4 D5 B4 G4 Ab4 G4 -", "G4 E5 G4 C5 Db5 C5 -", "C#5 E5 C#5 A4 Bb4 A4 -", "C5 E5 C5 G4 Ab4 G4 -", "B4 D5 B4 G4 Ab4 - B4"] },
    hookOct: -12, counter: { inst: "xylo", oct: 12 },
    comp: { inst: "piano", pattern: "-x-x-x-x", oct: 4, vel: 0.45, staccato: 0.5 },
    bass: { inst: "tuba", pattern: "x---x---", notes: [0, 7] },
    drums: { kick: "x-------x-------", woodblock: "--x---x---x---x-", shaker: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["shaker"] }, fill: "woodblock",
  },

  // "In This Town": ONE original tune for a whole video, in mood variants (the same melody and chords, another
  // arrangement), so a short keeps one recognisable song instead of a new one every beat. Its sound and progression come
  // from measuring a dreamcore "In this town" video the user shared: about 94 bpm with a chord per bar, roots a major
  // third apart (Bbmaj7, F#m add9, Dmaj7, then F#maj7: the minor-to-major flip is the uncanny part), a steady soft
  // eighth-note arpeggio of near-sine synths, no drums, no bass, nothing much above 1.5 kHz, a lot of reverb. Written
  // three semitones up and slowed by exactly three semitones (`slowed`: pitch and tempo together, like a slowed edit)
  // with a slow tape wobble (`wow`), so it sounds at the measured pitch and tempo. The melody is our own.
  town: {
    title: "In This Town", about: "slowed dreamcore synths: a soft eighth-note arpeggio, a triangle-wave tune, no bass, muffled and drowned in reverb (the town family's base)",
    bpm: 111.5, key: "A", chords: "Dbmaj7 Amadd9 Fmaj7 Amaj7 Dbmaj7 Amadd9 Fmaj7 Amaj7",
    hook: { inst: "dreamlead", vel: 0.75, on: [0, 1.5, 2, 3], dur: [1.4, 0.45, 0.95, 0.9], bars: [
      "F5 Eb5 C5 Ab4", "E5 B4 C5 -", "A5 G5 E5 C5", "E5 C#5 G#4 -", "Ab5 F5 Eb5 C5", "E5 C5 B4 A4", "C5 E5 G5 A5", "G#5 E5 C#5 -"] },
    arp: { inst: "dream", count: 4, order: "0123", pattern: "xxxxxxxx", subdiv: "8n", oct: 4, vel: 0.55 },
    pad: { inst: "warmpad", oct: 4, vel: 0.35 }, contrast: { drop: ["pad"] },
    lowpass: 1800, reverb: { size: 0.94, wet: 1.8 }, slowed: 2 ** (-3 / 12), wow: 0.003,
  },
  "town-tense": {
    like: "town", about: "the town tune, uneasy: piano down low, a ticking clock, a heartbeat kick, a quiet pulse over a low pedal",
    hookOct: -12, pad: { inst: "strings", oct: 3, vel: 0.5 }, pulse: { inst: "pulse", pattern: "x-x-x-x-", note: "A3", vel: 0.4 },
    bass: { inst: "sub", pattern: "x_______", notes: [0], pedal: true }, drums: { kick: "x--x------------", tick: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["pulse"] }, lowpass: 5000, reverb: { size: 0.9, wet: 1.3 }, slowed: 0.78, wow: 0.006,
  },
  "town-sad": {
    like: "town", about: "the town tune, sad: slower, piano and broken chords, the violin holding under it, even more reverb",
    hook: { vel: 0.62 }, counter: { inst: "violin", oct: 0, sustain: true }, pad: { inst: "strings", oct: 3, vel: 0.6 },
    arp: { inst: "piano", count: 4, order: "0121", pattern: "xxxxxxxx", subdiv: "8n", oct: 3, vel: 0.32 },
    bass: { inst: "sub", pattern: "x_______", notes: [0] }, crackle: true, lowpass: 6000, reverb: { size: 0.95, wet: 1.9 }, slowed: 0.75, wow: 0.005,
  },
  "town-happy": {
    like: "town", about: "the town tune, warm and hopeful: a music box doubling it, fingerpicked guitar, a soft kick and shaker",
    hook: { sparkle: "musicbox" }, swing: 0.12, pad: { inst: "warmpad", oct: 4, vel: 0.45 },
    arp: { inst: "nylon", count: 4, order: "0121", pattern: "xxxxxxxx", subdiv: "8n", oct: 3, vel: 0.55 },
    bass: { inst: "sub", pattern: "x___x_x_", notes: [0, 0, 7] }, drums: { kick: "x-------x-------", snap: "----x-------x---", shaker: "x-x-x-x-x-x-x-x-" },
    contrast: { drop: ["kick"] }, crackle: true, lowpass: 9000, reverb: { size: 0.88, wet: 1.2 }, slowed: 0.94, wow: 0.002,
  },
  "town-funny": {
    like: "town", about: "the town tune, goofy: tiptoe pizzicato, piano offbeats, oom-pah tuba, woodblock, a xylophone answering",
    hook: { inst: "pizzhi", vel: 1 }, swing: 0.15, counter: { inst: "xylo", oct: 12 },
    comp: { inst: "piano", pattern: "-x-x-x-x", oct: 4, vel: 0.4, staccato: 0.5 }, bass: { inst: "tuba", pattern: "x---x---", notes: [0, 7] },
    drums: { kick: "x-------x-------", woodblock: "--x---x---x---x-" }, contrast: { drop: ["woodblock"] }, fill: "woodblock",
    reverb: { size: 0.8, wet: 0.8 }, slowed: 1, wow: 0,
  },
  "town-hype": {
    like: "town", about: "the town tune, slowed phonk: cowbell lead, gliding 808, clap, rolling hi-hats",
    hook: { inst: "cowbell", vel: 1 }, bass: { inst: "808", pattern: "x_____x___x_____", subdiv: "16n", notes: [0, 0, 12] },
    drums: { kick: "x-----x---x-----", clap: "----x-------x---", hat: "x-x-x-x-x-x-x-x-" }, contrast: { drop: ["clap"] }, fill: "hatroll",
    sidechain: 0.25, reverb: { size: 0.85, wet: 0.9 }, slowed: 0.9, wow: 0.002,
  },
  "town-memory": {
    like: "town", about: "the town tune as a worn 1930s ballroom record: clarinet and strings, a foxtrot piano and tuba, brushes; slowed, warbling, far away (the haunted-ballroom technique, our own tune)",
    hook: { inst: "clarinet", vel: 0.8 }, pad: { inst: "strings", oct: 4, vel: 0.55 }, comp: { inst: "piano", pattern: "x-x-x-x-", oct: 4, vel: 0.35, staccato: 0.6 },
    bass: { inst: "tuba", pattern: "x---x---", notes: [0, 7] }, drums: { shaker: "x-x-x-x-x-x-x-x-" },
    crackle: true, record: true, reverb: { size: 0.95, wet: 1.6 }, slowed: 0.8, wow: 0.009,
  },

  // "Lullaby": a second song family, a slow 3/4 waltz with a real bass, its sound and progression measured from a
  // gentle game-soundtrack reprise the user shared: about 111 bpm, a chord per bar, sustained soft tones, sparse notes,
  // nothing bright, and the chords F#m, B7/D#, Gmaj7, the borrowed minor iv (Gm9), D/F#, E7, D#m7b5. Melody our own.
  lullaby: {
    title: "Lullaby", about: "a slow 3/4 waltz: soft piano tune over held strings and a round bass, a borrowed minor chord for the ache (the lullaby family's base)",
    bpm: 111, meter: 3, key: "D", chords: "F#m B7/D# Gmaj7 Gmaj7 Gm9 D/F# E7 D#m7b5",
    hook: { inst: "piano", vel: 0.7, on: [0, 1.5, 2], dur: [1.4, 0.45, 0.95], bars: [
      "C#5 B4 A4", "F#5 D#5 B4", "F#5 D5 B4", "A5 F#5 D5", "A5 F5 D5", "F#5 E5 D5", "E5 D5 B4", "A4 C#5 -"] },
    pad: { inst: "strings", oct: 4, vel: 0.55 }, bass: { inst: "sub", pattern: "x_____", notes: [0] },
    contrast: { drop: ["pad"] }, lowpass: 3500, reverb: { size: 0.9, wet: 1.4 },
  },
  "lullaby-sad": {
    like: "lullaby", about: "the lullaby, slower and alone: piano, the violin holding under it, slowed down",
    hook: { vel: 0.62 }, counter: { inst: "violin", oct: 0, sustain: true }, pad: { inst: "strings", oct: 3, vel: 0.5 },
    bass: { inst: "sub", pattern: "x_____", notes: [0] }, lowpass: 4000, reverb: { size: 0.95, wet: 1.8 }, slowed: 2 ** (-2 / 12), wow: 0.003,
  },
  "lullaby-dream": {
    like: "lullaby", about: "the lullaby on the town's dreamcore synths: triangle tune, soft eighth-note arpeggio, muffled, slowed",
    hook: { inst: "dreamlead" }, arp: { inst: "dream", count: 3, order: "012", pattern: "xxxxxx", subdiv: "8n", oct: 4, vel: 0.5 },
    pad: { inst: "warmpad", oct: 4, vel: 0.35 }, lowpass: 1800, reverb: { size: 0.94, wet: 1.8 }, slowed: 2 ** (-3 / 12), wow: 0.003,
  },
  "lullaby-memory": {
    like: "lullaby", about: "the lullaby as a worn 1930s ballroom record: piano and strings, a soft tuba on the downbeat, slowed, warbling, far away",
    pad: { inst: "strings", oct: 4, vel: 0.55 }, comp: { inst: "piano", pattern: "--x-x-", oct: 4, vel: 0.3, staccato: 0.6 },
    bass: { inst: "tuba", pattern: "x-----", notes: [0] }, crackle: true, record: true, reverb: { size: 0.95, wet: 1.6 }, slowed: 0.8, wow: 0.009,
  },
};
// a variant (`like`) keeps its base's tune (tempo, key, chords, the hook's notes) and brings its own arrangement
for (const [k, t] of Object.entries(THEMES)) if (t.like) {
  const b = THEMES[t.like], { like, ...own } = t;
  THEMES[k] = { title: `${b.title} (${k.slice(t.like.length + 1)})`, family: like, bpm: b.bpm, key: b.key, meter: b.meter, chords: b.chords, ...own, hook: { ...b.hook, ...own.hook } };
}
export const SCORE_THEMES = Object.keys(THEMES);
/** One line per theme: its title and what it sounds like. */
export const SCORE_ABOUT = Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, `"${t.title}": ${t.about}`]));
export const MIX_VERSIONS = ["voice", "hook", "bed"];
/** How long a theme's loop is (seconds): 8 bars at its tempo. */
export const loopSeconds = (theme) => (BARS * (THEMES[theme].meter ?? 4) * 60) / THEMES[theme].bpm / (THEMES[theme].slowed ?? 1);
/** The family a theme belongs to (town-sad -> town; a blueprint theme is its own). */
export const familyOf = (theme) => THEMES[theme]?.family ?? theme;

// Mix targets (dBFS RMS while playing) and reverb sends, per part. The mix balances itself to these.
const LEVEL = { kick: -16, snare: -21, clap: -22, rim: -25, hat: -28, ohat: -28, shaker: -31, snap: -27, woodblock: -26, tick: -29, tom: -21, crash: -31, crackle: -40,
  bass: -17, pad: -24, comp: -21, arp: -24, pulse: -29, chug: -23, hook: -17, sparkle: -30, counter: -25 };
const SEND = { pad: 0.35, comp: 0.2, arp: 0.3, hook: 0.22, sparkle: 0.45, counter: 0.35, snare: 0.2, clap: 0.25, rim: 0.2, snap: 0.2, woodblock: 0.18, tom: 0.25, crash: 0.1, hat: 0.04, ohat: 0.08, shaker: 0.08, tick: 0.1 };
const MIX = { voice: { hook: -3, counter: -3, sparkle: -2, pocket: -4 }, hook: { hook: 1.5, counter: 0, sparkle: 0, pocket: -1.5 }, bed: { pocket: -3 } };
const DUCKED = ["pad", "bass", "comp", "arp", "chug"];

const QUALITY = { "": "M", m: "m", m7: "m7", maj7: "maj7", 7: "7th", 9: "9th", m9: "m9", add9: "Madd9", madd9: "madd9", mMaj7: "m/ma7", m7b5: "m7b5", m6: "m6", "7b9": "7b9", 6: "6th" };
const NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"], nameOf = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
/** scribbletune: a chord symbol (Am7, C9, A/C#, A7b9, CmMaj7...) -> its pitch classes and the bass note (the slash note). */
export function parseChord(sym) {
  const m = /^([A-G][b#]?)([^/]*)(?:\/([A-G][b#]?))?$/.exec(sym);
  if (!m || !(m[2] in QUALITY)) throw new Error(`music: can't read the chord "${sym}" (qualities: ${Object.keys(QUALITY).map((q) => q || "major").join(", ")})`);
  const tones = stChord(`${m[1]}4 ${QUALITY[m[2]]}`).map(S.noteMidi);
  let root = S.noteMidi(`${m[3] ?? m[1]}2`); if (root < 36) root += 12;
  const fifth = (tones[0] + 7) % 12; // the chord's own fifth (in A/C# the fifth is E, not G#)
  return { sym, root, third: tones[1] % 12, fifth, pcs: [...new Set(tones.map((t) => t % 12))] };
}
/** The closest inversion to the last chord (voice-leading), in close position inside [lo, hi]. */
function voice(pcs, prev, lo, hi) {
  let best = null, bestScore = Infinity;
  for (let inv = 0; inv < pcs.length; inv++) for (let base = lo; base < lo + 12; base++) {
    if (base % 12 !== pcs[inv]) continue;
    const v = [base]; for (let k = 1; k < pcs.length; k++) { let x = v[v.length - 1] + 1; while (x % 12 !== pcs[(inv + k) % pcs.length]) x++; v.push(x); }
    if (v[v.length - 1] > hi) continue;
    const mid = v.reduce((a, b) => a + b) / v.length;
    const score = prev ? v.reduce((s, x, i) => s + Math.abs(x - (prev[i] ?? prev[prev.length - 1])), 0) : Math.abs(mid - (lo + hi) / 2) * v.length;
    if (score < bestScore) { bestScore = score; best = v; }
  }
  return best ?? pcs.map((p) => lo + ((p - lo) % 12 + 12) % 12);
}
/** scribbletune: one bar of a pattern -> onsets {tick, len, vel, note} (ticks from the bar's start). */
function bar(pattern, { subdiv = "8n", notes = "C4", accent, sizzle } = {}) {
  const out = []; let tick = 0;
  for (const n of clip({ notes, pattern, subdiv, accent, accentLow: 70, sizzle, amp: 110 })) {
    if (tick >= BAR) break;
    if (n.note) out.push({ tick, len: n.length, vel: n.level / 127, note: n.note });
    tick += n.length;
  }
  return out;
}
/** The written hook -> per bar [{beat, len, m}] (validated: one note or "-" per onset). */
function hookBars(T) {
  const H = T.hook; if (H.bars.length !== BARS) throw new Error(`${T.title}: the hook needs ${BARS} bars`);
  return H.bars.map((line, b) => {
    const cells = line.trim().split(/\s+/); if (cells.length !== H.on.length) throw new Error(`${T.title} bar ${b + 1}: ${cells.length} notes for ${H.on.length} onsets`);
    return cells.map((c, k) => (c === "-" ? null : { beat: H.on[k], len: H.dur[k], m: S.noteMidi(c) + (T.hookOct ?? 0) })).filter(Boolean);
  });
}
const pick = (c, near, r, not) => { let best = null; for (let m = near - 7; m <= near + 7; m++) if (c.pcs.includes(m % 12) && m !== not && (best == null || Math.abs(m - near) < Math.abs(best - near) || (Math.abs(m - near) === Math.abs(best - near) && r() < 0.5))) best = m; return best; };
/**
 * The countervoice: short answers from the chord in the gaps the hook leaves (gaps only: it never plays over the hook),
 * a quick "da-da" in a short gap, a longer reply in a long one, in bars 2, 4 and 6 (call and response); `keepSilence`
 * leaves gaps of a beat or more empty (comedy: the awkward pause is the joke). `sustain` holds one chord tone through
 * every gap instead (the sad violin). Bar 8 is left to the turnaround and its pickup.
 */
function counterNotes(T, hook, chords, b, r) {
  const C = T.counter, notes = hook[b], gaps = [], top = Math.max(...hook.flat().map((n) => n.m)) - (T.hookOct ?? 0), c = chords[b];
  if (b === BARS - 1 || (!C.sustain && b % 2 === 0)) return [];
  for (let k = 0; k <= notes.length; k++) { const from = k ? notes[k - 1].beat + notes[k - 1].len : 0, to = k < notes.length ? notes[k].beat : T.meter ?? 4; if (to - from >= 0.45) gaps.push([from, to]); }
  const out = [];
  for (const [from, to] of gaps) {
    if (C.sustain) { if (to - from >= 0.6) out.push({ beat: from + 0.08, len: to - from - 0.12, m: pick(c, top - 9 + (C.oct ?? 0), r) }); continue; }
    if (C.keepSilence && to - from >= 0.9) continue;
    const start = Math.ceil((from + 0.04) * 4) / 4, room = to - start, step = room >= 1 ? 0.5 : 0.25, count = Math.min(3, Math.floor(room / step + 1e-6));
    let m = pick(c, top - 2 + (C.oct ?? 0), r);
    for (let k = 0; k < count; k++) { out.push({ beat: start + k * step, len: step * 0.85, m }); m = pick(c, m - 3, r, m); }
  }
  return out;
}

/** Render `theme` as a seamless 8-bar loop (seed: humanising and fills; the same seed gives the same loop). */
export function score(theme, seed = 1, { notes: log, stems, mix = "voice" } = {}) {
  const T = THEMES[theme]; if (!T) throw new Error(`unknown score theme ${theme}`);
  BAR = TPQ * (T.meter ?? 4);
  if (!MIX[mix]) throw new Error(`music: mix "${mix}" (${MIX_VERSIONS.join(", ")})`);
  const slow = T.slowed ?? 1, beat = 60 / T.bpm, barSec = beat * (T.meter ?? 4), TAIL = 4, r = S.rng(seed * 2654435761 + theme.length * 97);
  const len = Math.round(BARS * barSec * SR), n = len + TAIL * SR, chords = T.chords.split(" ").map(parseChord), hook = hookBars(T);
  const tracks = {}, track = (k) => (tracks[k] ??= new S.Track(n, k === "comp" ? -0.2 : k === "hook" ? 0.05 : k === "counter" ? 0.3 : k === "arp" ? -0.25 : 0));
  const swing = (T.swing ?? 0) * beat * 0.5, kicks = [];
  const time = (b, tick) => b * barSec + (tick / TPQ) * beat + (tick % TPQ === TPQ / 2 ? swing : tick % (TPQ / 2) === TPQ / 4 ? swing * 0.5 : 0);
  const human = (s = 0.004) => (r() - 0.5) * 2 * s;
  let last808 = null;
  const play = (role, inst, t, m, dur, vel) => {
    log?.push({ role, inst, t: Math.max(0, t) / slow, m, dur: dur / slow, vel }); // as heard (slowed); m is the written note if (t < 0) t += len / SR; // a note played a hair early wraps to the loop's end
    const tr = track(role), o = { r, pan: 0 };
    if (inst === "epiano") S.epiano(tr, t, m, dur, vel, o);
    else if (inst === "piano") S.piano(tr, t, m, dur, vel, o);
    else if (["marimba", "vibes", "glock", "bell", "celesta", "musicbox", "xylo"].includes(inst)) S.mallet(tr, t, m, dur, vel, { ...o, kind: inst });
    else if (inst === "uke") S.pluck(tr, t, m, dur, vel, { ...o, t60: 0.7, bright: 0.9 });
    else if (inst === "nylon") S.pluck(tr, t, m, dur, vel, { ...o, t60: 1.5, bright: 0.3 });
    else if (inst === "pizz") S.pluck(tr, t, m, Math.min(dur, beat * 0.9), vel, { ...o, t60: 0.7, bright: 0.25 });
    else if (inst === "pizzhi") S.pluck(tr, t, m, Math.min(dur, beat * 0.6), vel, { ...o, t60: 0.45, bright: 0.55 });
    else if (inst === "whistle") S.whistle(tr, t, m, dur, vel, o);
    else if (inst === "cowbell") S.cowbell(tr, t, m, dur, vel, o);
    else if (inst === "808") { S.bass808(tr, t, m, dur, vel, { from: last808 }); last808 = m; }
    else if (inst === "sub") S.subBass(tr, t, m, dur, vel);
    else S.analog(tr, t, m, dur, vel, { ...S.PATCH[inst], r });
  };
  const drum = (part, t, v) => {
    if (t < 0) t += len / SR;
    const tr = track(part);
    if (part === "kick") { S.kick(tr, t, v, T.bass?.inst === "808" ? { decay: 9, punch: 150, click: 0.5, r } : { r }); kicks.push(t); }
    else if (part === "snare") S.snare(tr, t, v, { r }); else if (part === "clap") S.clap(tr, t, v, { r }); else if (part === "rim") S.rim(tr, t, v, { r });
    else if (part === "hat") S.hat(tr, t, v, { r }); else if (part === "ohat") S.hat(tr, t, v, { open: true, r }); else if (part === "shaker") S.shaker(tr, t, v, { r });
    else if (part === "snap") S.snap(tr, t, v, { r }); else if (part === "woodblock") S.woodblock(tr, t, v, { f0: r() < 0.5 ? 950 : 1250, r });
    else if (part === "tick") S.woodblock(tr, t, v, { f0: Math.round(t / (beat / 2)) % 2 ? 2100 : 2600, decay: 90, pan: 0.35, r }); // tick, tock
    else if (part === "tom") S.tom(tr, t, v, { f0: 82, r });
  };
  const V = MIX[mix], wantHook = mix !== "bed";

  let prevComp = null, prevPad = null;
  for (let b = 0; b < BARS; b++) {
    const c = chords[b], next = chords[(b + 1) % BARS], t0 = b * barSec, contrast = b === 4 || b === 5, dropped = new Set(contrast ? T.contrast?.drop ?? [] : []);
    const on = (part) => !dropped.has(part);
    if (T.pad && on("pad")) { const o = T.pad.oct ?? 4, v = voice(c.pcs, prevPad, 12 * (o + 1) - 7, 12 * (o + 1) + 9); prevPad = v; for (const m of v) play("pad", T.pad.inst, t0, m, barSec + 0.05, T.pad.vel ?? 0.7); }
    if (T.comp && on("comp")) {
      const v = voice(c.pcs, prevComp, 12 * (T.comp.oct + 1) - 5, 12 * (T.comp.oct + 1) + 12); prevComp = v;
      for (const h of bar(T.comp.pattern, { subdiv: T.comp.subdiv, accent: "x-x-" })) v.forEach((m, k) => play("comp", T.comp.inst, time(b, h.tick) + k * (T.comp.strum ?? 0.004) + human(), m, (h.len / TPQ) * beat * (T.comp.staccato ?? 0.9), h.vel * (T.comp.vel ?? 0.75)));
    }
    if (T.arp && on("arp")) { // scribbletune's arp over the chord (fingerpicking, broken chords)
      const notes = stArp({ chords: [voice(c.pcs, null, 12 * (T.arp.oct + 1), 12 * (T.arp.oct + 1) + 16).map(nameOf)], count: T.arp.count, order: T.arp.order });
      for (const h of bar(T.arp.pattern, { subdiv: T.arp.subdiv ?? "16n", notes, accent: "x---x---" })) play("arp", T.arp.inst, time(b, h.tick) + human(0.003), S.noteMidi(h.note[0]), (h.len / TPQ) * beat * 1.6, h.vel * (T.arp.vel ?? 0.7));
    }
    if (T.pulse && on("pulse")) for (const h of bar(T.pulse.pattern, { subdiv: T.pulse.subdiv ?? "8n" })) play("pulse", T.pulse.inst, time(b, h.tick), S.noteMidi(T.pulse.note), (h.len / TPQ) * beat * 0.35, h.vel * (T.pulse.vel ?? 0.6));
    if (T.chug && on("chug")) for (const h of bar(T.chug.pattern, { subdiv: "16n", accent: "x---x---x---x---" })) for (const iv of [0, 7, 12]) play("chug", "chug", time(b, h.tick) + human(0.002), c.root + 12 + iv, (h.len / TPQ) * beat * 0.8, h.vel * T.chug.vel);
    if (T.bass && on("bass")) { // root / fifth / octave on the pattern; walking (quarters, chromatic step into the next chord); a pedal
      const hits = bar(T.bass.pattern, { subdiv: T.bass.subdiv ?? "8n" });
      hits.forEach((h, k) => {
        const iv = T.bass.walk ? [0, "3", 7, 0][k % 4] : T.bass.notes[k % T.bass.notes.length], up = (pc) => c.root + ((pc - c.root) % 12 + 12) % 12;
        let m = T.bass.pedal ? chords[0].root : iv === "3" ? up(c.third) : iv % 12 === 7 ? up(c.fifth) + iv - 7 : c.root + iv;
        if (T.bass.walk && k === hits.length - 1) m = next.root + (next.root > c.root ? -1 : 1);
        while (m > 52) m -= 12; while (m < 31) m += 12;
        const nextTick = hits[k + 1]?.tick ?? BAR, dur = T.bass.inst === "808" ? ((nextTick - h.tick) / TPQ) * beat * 0.95 : (h.len / TPQ) * beat * (T.bass.gate ?? 0.92);
        play("bass", T.bass.inst, time(b, h.tick) + human(0.002), m, dur, h.vel * (T.bass.vel ?? 0.9));
      });
    }
    // the hook (and its sparkle an octave up on the strong beats), the countervoice in its gaps
    if (wantHook) for (const nt of hook[b]) {
      const t = time(b, nt.beat * TPQ) + human(0.005), vel = (nt.beat % 1 === 0 ? 0.92 : 0.78) * (T.hook.vel ?? 1) * (0.94 + r() * 0.1);
      play("hook", T.hook.inst, t, nt.m, nt.len * beat, vel);
      if (T.hook.sparkle && nt.beat % 2 === 0) play("sparkle", T.hook.sparkle, t, nt.m + 12 - (T.hookOct ?? 0), nt.len * beat, vel * 0.8);
    }
    if (wantHook && T.counter) for (const nt of counterNotes(T, hook, chords, b, r)) play("counter", T.counter.inst, time(b, nt.beat * TPQ) + human(0.006), nt.m, nt.len * beat, 0.7);
    // drums: one bar per part; bar 8 (and sometimes bar 4) ends in a fill that turns the loop around
    if (T.drums) {
      const fillBar = b === BARS - 1 || (b === 3 && r() < 0.5), fillBeats = b === BARS - 1 ? 1 : 0.5;
      for (const [part, pat] of Object.entries(T.drums)) {
        if (!on(part)) continue;
        let hits = bar(pat, { subdiv: "16n", sizzle: part === "hat" || part === "shaker" ? "cos" : false, accent: part === "shaker" ? "x-x-" : undefined });
        if (fillBar && T.fill && part !== "kick" && part !== "hat") hits = hits.filter((h) => h.tick < BAR - fillBeats * TPQ);
        for (const h of hits) drum(part, time(b, h.tick) + human(0.0025), h.vel * (0.9 + r() * 0.1));
      }
      if (fillBar && T.fill) {
        const roll = T.fill === "hatroll", steps = fillBeats * (roll ? 8 : 4);
        for (let k = 0; k < steps; k++) {
          const t = time(b, BAR - fillBeats * TPQ + k * (roll ? TPQ / 8 : TPQ / 4)), v = 0.5 + (k / steps) * 0.45;
          if (T.fill === "tom") S.tom(track("tom"), t, v, { f0: [196, 165, 131, 110][k % 4], pan: 0.4 - (k % 4) * 0.25, r });
          else if (roll) S.hat(track("hat"), t, v * 0.8, { r });
          else drum(["clap", "rim", "woodblock", "tick"].includes(T.fill) ? T.fill : "snare", t, v);
        }
      }
      if (T.crash && b === 0) S.crash(track("crash"), 0, 0.8, { r });
    }
  }
  if (T.crackle) { const tr = track("crackle"); S.crackle({ n: len, L: tr.L, R: tr.R }, r); } // vinyl over the loop only

  // mix: each part to its level (the mix version moves the hook), sidechain pumping from the kick, reverb and delay sends
  const L = new Float32Array(n), R = new Float32Array(n), sendL = new Float32Array(n), sendR = new Float32Array(n), dL = new Float32Array(n), dR = new Float32Array(n);
  let duck = null;
  if (T.sidechain && kicks.length) {
    duck = new Float32Array(n).fill(1); const rel = beat * 0.55;
    for (const k of kicks) for (const k2 of [k, k + len / SR]) { const i0 = Math.round(k2 * SR); for (let i = 0; i < rel * SR && i0 + i < n; i++) { const x = i / (rel * SR), g = 1 - T.sidechain * (i < 0.004 * SR ? i / (0.004 * SR) : (1 - x) ** 2); duck[i0 + i] = Math.min(duck[i0 + i], g); } }
  }
  const wet = T.reverb?.wet ?? 1;
  for (const [role, tr] of Object.entries(tracks)) {
    tr.fold(); if (stems) stems[role] = tr; const rms = S.activeRms(tr.L, tr.R); if (!rms) continue;
    const g = S.db((LEVEL[role] ?? -24) + (V[role] ?? 0)) / rms, s = (SEND[role] ?? 0) * wet, dsend = role === "hook" || role === "counter" ? T.delay ?? 0 : 0, dk = duck && DUCKED.includes(role);
    for (let i = 0; i < n; i++) {
      const k = dk ? duck[i] : 1, l = tr.L[i] * g * k, rr = tr.R[i] * g * k;
      L[i] += l; R[i] += rr; sendL[i] += l * s; sendR[i] += rr * s; if (dsend) { dL[i] += l * dsend; dR[i] += rr * dsend; }
    }
  }
  const [rl, rr] = S.reverb(sendL, sendR, { size: T.reverb?.size ?? 0.84, damp: 0.4 });
  for (let i = 0; i < n; i++) { L[i] += rl[i]; R[i] += rr[i]; }
  if (T.delay) { const [pl, pr] = S.pingPong(dL, dR, beat * 0.75); for (let i = 0; i < n; i++) { L[i] += pl[i]; R[i] += pr[i]; } }
  // wrap everything past the end into the start, then master three copies back to back and keep the middle one (at both
  // of its edges the compressor, filters and the limiter's lookahead see the loop around them, as on repeat)
  const WL = new Float32Array(3 * len), WR = new Float32Array(3 * len);
  for (let i = 0; i < n; i++) { const j = i % len; WL[j] += L[i]; WR[j] += R[i]; }
  if (T.record) oldRecord(WL, WR, len);
  let ML = WL, MR = WR, N = len;
  if (slow !== 1 || T.wow) [ML, MR, N] = slowDown(WL.subarray(0, len), WR.subarray(0, len), slow, T.wow ?? 0);
  ML.copyWithin(N, 0, N); MR.copyWithin(N, 0, N); ML.copyWithin(2 * N, 0, N); MR.copyWithin(2 * N, 0, N);
  S.master(ML, MR, { lowpass: T.lowpass ?? 0, voicePocket: V.pocket, fadeIn: 0, fadeOut: 0 });
  return [ML.slice(N, 2 * N), MR.slice(N, 2 * N)];
}
/** An old 78 rpm record: a narrow band (no lows, no highs, a honk around 1.2 kHz), nearly mono. Filtered around the loop
 * (a first pass settles the filters), so it stays seamless. */
function oldRecord(L, R, n) {
  const f = () => [new S.Biquad("highpass", 280, 0.8), new S.Biquad("lowpass", 3600, 0.9), new S.Biquad("peak", 1200, 1, 4)];
  const fl = f(), fr = f(), oL = new Float32Array(n), oR = new Float32Array(n);
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
    const m = (L[i] + R[i]) / 2, sd = (L[i] - R[i]) / 2 * 0.25; // width down to a quarter
    oL[i] = fl.reduce((x, b) => b.run(x), m + sd); oR[i] = fr.reduce((x, b) => b.run(x), m - sd);
  }
  L.set(oL); R.set(oR);
}
/**
 * A slowed edit of a loop: played back `slow` times as fast (pitch and tempo down together, like a slowed-and-reverb
 * edit), with a tape wobble of `wow` (relative pitch swing, about 0.5 Hz). Read around the loop, the wobble a whole
 * number of cycles per loop, so the result is still a seamless loop. Returns [left, right, length] with room for 3 copies.
 */
function slowDown(L, R, slow, wow) {
  const n = L.length, N = Math.round(n / slow), k = Math.max(1, Math.round((N / SR) * 0.5)), A = (wow * N) / (2 * Math.PI * k) * (n / N);
  const OL = new Float32Array(3 * N), OR = new Float32Array(3 * N);
  const at = (x, p) => { // Catmull-Rom between samples, around the loop
    const i = Math.floor(p), f = p - i, a = x[(i - 1 + n) % n], b = x[i % n], c = x[(i + 1) % n], d = x[(i + 2) % n];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };
  for (let j = 0; j < N; j++) {
    let p = (j * n) / N + A * Math.sin((2 * Math.PI * k * j) / N); p = ((p % n) + n) % n;
    OL[j] = at(L, p); OR[j] = at(R, p);
  }
  return [OL, OR, N];
}
