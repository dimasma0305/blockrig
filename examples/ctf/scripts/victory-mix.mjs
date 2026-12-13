// Local mix for Mustafa Saboori's Aura Farming, extended by INSVNIA.
// https://www.youtube.com/watch?v=Y2_gApid9L4
import fs from "node:fs";
import { encore } from "../src/direction/cues.js";
import { execFileSync } from "node:child_process";
import { createTimeline, rng } from "blockrig/video";

const source = "out/amv/insvnia.webm";
if (!fs.existsSync(source)) process.exit(0);
const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const timingsFile = "assets/audio/timings.json", timings = json(timingsFile);
const { SHOTS, TOTAL } = createTimeline(json("src/generated/story.json"), timings);
const win = SHOTS.find(s => s.id === "s13"), dance = SHOTS.find(s => s.id === "s15");
const cue = timings.music.find(m => m.theme === "phonk-130" && m.from === win?.start);
if (!cue || !dance) process.exit(0);

// An instrumental extension has no new voice takes. Keep the final cue
// aligned with the compiled shot length even when using the existing takes.
if (dance === SHOTS.at(-1) && cue === timings.music.at(-1)) {
  cue.to = TOTAL;
  timings.total = TOTAL;
}
const rate = 48000, solo = dance.start - cue.from;
const frames = Math.round(rate * (cue.to - cue.from)), drop = Math.round(solo * rate);
const offset = 17.30 - solo;
if (offset < 0) throw new Error("The buildup is longer than the selected recording");
const raw = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-ss", String(offset), "-i", source,
  "-t", String(cue.to - cue.from + 0.05), "-ac", "2", "-ar", String(rate), "-f", "f32le", "pipe:1"], { maxBuffer: 16e6 });
const input = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
if (input.length < frames * 2) throw new Error("The clip does not cover the full dance");
const output = new Float32Array(frames * 2);
const ramp = t => Math.min(1, Math.max(0, t));
const beat = 60 / 110.5, tau = Math.PI * 2;
const random = rng(827), wind = [0, 0], rumble = [0, 0];
function thump(t) {
  if (t < 0 || t > 0.5) return 0;
  const phase = tau * (51 * t + 1.3 * (1 - Math.exp(-43 * t)));
  return ramp(t / .004) * Math.exp(-19 * t) * (Math.sin(phase) + .45 * Math.sin(2 * phase));
}
// A short metallic attack with a stereo tail. The upper partials die away first.
function chime(t, side) {
  if (t < 0 || t > 2.4) return 0;
  const p = tau * (415.3 + side * .65) * t;
  return ramp(t / .006) * Math.exp(-2.8 * t) * (Math.sin(p) * .55 +
    Math.sin(p * 2.01) + .65 * Math.sin(p * 3.98) * Math.exp(-6 * t));
}
// A widening wash of distant voices. Different pitches, envelopes and stereo
// positions for each shout, with the loudest response just after the catch.
const fans = rng(339);
const stands = new Float32Array(output.length);
if (dance.location==="street" && dance.dur > encore.start) {
  for (const beat of [encore.ear,encore.open,encore.leap,encore.catch,encore.fist]) {
    for(let n=0;n<54;n++){
      const start=drop+Math.round(rate*(beat+fans()*.48));
      const len=Math.round(rate*(.36+1.35*fans()));
      const pitch=256+fans()*330, pan=fans()*.9+.05, gain=.008+fans()*.009;
      let phase=fans()*tau;
      for(let k=0;k<len && start+k<frames;k++){
        const u=k/len;
        phase+=tau*pitch*(1+.19*Math.sin(4*u)+.022*Math.sin(45*u+n))/rate;
        const y=gain*ramp(u*7)*ramp((1-u)*2)*(Math.sin(phase)+.55*Math.sin(2*phase)+.22*Math.sin(3*phase));
        stands[(start+k)*2]+=y*pan;
        stands[(start+k)*2+1]+=y*(1-pan);
      }
    }
  }
}
let peak = 0;
for (let i = 0; i < frames; i++) {
  const t = (i - drop) / rate;
  const back = t - beat * 7, gold = t - beat * 8;
  const hush = ramp((t + .63) / .12) * ramp(-t / .012);
  const recall = ramp((back + .04) / .07) * ramp(-gold / .012);
  const level = ramp(i / .45 / rate) * (.27 + .73 * ramp((t + .25) / .25)) * (1 - hush) * (1 - .88 * recall);
  const pause = ramp((t-encore.leap+.29)/.19)*ramp((encore.leap-t)/.018);
  const heart = .55 * thump(t + .465) + .38 * thump(t + .285) + .62 * thump(back);
  const impact = .38 * thump(t) + .32 * thump(t - 4 * beat) + .49 * thump(gold);
  const air = .6 * Math.exp(-14 * Math.abs(t - beat * 4)) + .83 * Math.exp(-21 * Math.abs(gold + .19))
    + .43 * Math.exp(-10 * Math.abs(t - beat * 10));
  for (let j = 2 * i; j < 2 * i + 2; j++) {
    const side = j % 2;
    wind[side] += .21 * (2 * random() - 1 - wind[side]);
    rumble[side] += .025 * (wind[side] - rumble[side]);
    const ring = .083 * chime(t - 3 * beat, side) + .11 * chime(gold, side) + .072 * chime(t - 12 * beat, side);
    const cheers = stands[j] + .33*thump(t-encore.leap) + .36*thump(t-encore.catch)
      + .07*chime(t-encore.fist,side);
    const whoosh = .65*Math.exp(-7*Math.abs(t-encore.leap-.09)) + .42*Math.exp(-10*Math.abs(t-encore.catch));
    const fx = heart + impact + ring + cheers + (air+whoosh)*(wind[side] - rumble[side]);
    output[j] = (level * (1-.79*pause) * input[j] + fx) * ramp((frames - 1 - i) / (.24 * rate));
    peak = Math.max(peak, Math.abs(output[j]));
  }
}
if (!peak) throw new Error("Silent victory track");
for (let i = 0; i < output.length; i++) output[i] *= 0.94 / peak;
const file = "audio/eclipse.wav";
execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "f32le", "-ac", "2",
  "-ar", String(rate), "-i", "pipe:0", "-c:a", "pcm_s16le", "assets/" + file], { input: Buffer.from(output.buffer) });
cue.file = file;
// The show mixes its music bus at 0.13. Leave room for the voice and one-shots.
cue.gain = 5.35;
fs.writeFileSync(timingsFile, JSON.stringify(timings, null, 1));
console.log("CTF victory mix ready. Aura Farming drops at " + dance.start.toFixed(3) + " s.");
