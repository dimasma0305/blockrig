// Optional local CTF edit. Source timings refer to the stereo "Aura Farming" clip on
// https://soundboardbox.net/aura-farming-soundboard/ . Keep recordings out of the repository.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createTimeline } from "blockrig/video";

const source = "out/viral/aura-farming.mp3";
if (!fs.existsSync(source)) process.exit(0);
const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const timingsFile = "assets/audio/timings.json", timings = json(timingsFile);
const { SHOTS } = createTimeline(json("src/generated/story.json"), timings);
const win = SHOTS.find(s => s.id === "s13"), dance = SHOTS.find(s => s.id === "s15");
const cue = timings.music.find(m => m.theme === "phonk-130" && m.from === win?.start);
if (!cue || !dance) process.exit(0);

const rate = 48000, bar = 4 * 60 / 130, solo = dance.start - cue.from;
const raw = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", source, "-t", "13",
  "-ac", "2", "-ar", String(rate), "-f", "f32le", "pipe:1"], { maxBuffer: 6e6 });
const input = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
if (Math.abs(input.length / (2 * rate) - 12.42) > 0.06) throw new Error("Expected the 12.42 s stereo Pacu Jalur excerpt");

const frames = Math.round(rate * (cue.to - cue.from)), output = new Float32Array(2 * frames);
const ramp = x => Math.min(1, Math.max(0, x));
const at = t => 2 * Math.round(t * rate);
// Retain the low end of the centre channel and the stereo sides under the narrator.
// The first kick lands at 0.8 s on the rank reveal. Fade before the vocal edit.
let bass = 0, low = 0;
const alpha = 1 - Math.exp(-2 * Math.PI * 145 / rate);
for (let i = 0; i < Math.min(frames, Math.round(solo * rate)); i++) {
  const t = i / rate, j = at(t - 0.8 + 0.51);
  if (j < 0 || j + 1 >= input.length) continue;
  const mid = (input[j] + input[j + 1]) / 2, side = (input[j] - input[j + 1]) / 2;
  low += alpha * (mid - low);
  bass += alpha * (low - bass);
  const gain = 0.73 * ramp((t - 0.29) / 0.45) * ramp((solo - t) / 0.09);
  output[2 * i] = gain * (bass + 2 * side);
  output[2 * i + 1] = gain * (bass - 2 * side);
}
// A four-beat vocal cut on each half of the pose. Stop before the next line.
for (let start = solo; start < cue.to - cue.from - 0.05; start += bar) {
  const first = at(start), hook = at(6.035);
  for (let i = 0; i < Math.round(bar * rate) && first + 2 * i < output.length; i++) {
    const t = i / rate, gain = ramp(t / 0.009) * ramp((bar - t) / 0.065);
    for (let ch = 0; ch < 2; ch++) output[first + 2 * i + ch] = gain * input[hook + 2 * i + ch];
  }
}
const file = "audio/victory.wav";
execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-f", "f32le", "-ac", "2",
  "-ar", String(rate), "-i", "pipe:0", "-c:a", "pcm_s16le", "assets/" + file], { input: Buffer.from(output.buffer) });
cue.file = file;
cue.gain = 3.4;
fs.writeFileSync(timingsFile, JSON.stringify(timings, null, 1));
console.log("CTF victory mix ready. Vocal hook starts at " + dance.start.toFixed(3) + " s.");
