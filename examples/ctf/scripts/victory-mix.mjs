// Local mix for Mustafa Saboori's Aura Farming, extended by INSVNIA.
// https://www.youtube.com/watch?v=Y2_gApid9L4
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createTimeline } from "blockrig/video";

const source = "out/amv/insvnia.webm";
if (!fs.existsSync(source)) process.exit(0);
const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const timingsFile = "assets/audio/timings.json", timings = json(timingsFile);
const { SHOTS } = createTimeline(json("src/generated/story.json"), timings);
const win = SHOTS.find(s => s.id === "s13"), dance = SHOTS.find(s => s.id === "s15");
const cue = timings.music.find(m => m.theme === "phonk-130" && m.from === win?.start);
if (!cue || !dance) process.exit(0);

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
let peak = 0;
for (let i = 0; i < frames; i++) {
  const t = (i - drop) / rate;
  const level = ramp(i / (0.45 * rate)) * (0.27 + 0.73 * ramp((t + 0.46) / 0.44)) * ramp((frames - 1 - i) / (0.24 * rate));
  for (let j = 2 * i; j < 2 * i + 2; j++) {
    output[j] = level * input[j];
    peak = Math.max(peak, Math.abs(output[j]));
  }
}
if (!peak) throw new Error("Silent victory track");
for (let i = 0; i < output.length; i++) output[i] *= 0.94 / peak;
const file = "audio/eclipse.wav";
execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "f32le", "-ac", "2",
  "-ar", String(rate), "-i", "pipe:0", "-c:a", "pcm_s16le", "assets/" + file], { input: Buffer.from(output.buffer) });
cue.file = file;
cue.gain = 4.2;
fs.writeFileSync(timingsFile, JSON.stringify(timings, null, 1));
console.log("CTF victory mix ready. Aura Farming drops at " + dance.start.toFixed(3) + " s.");
