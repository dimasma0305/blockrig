// Shared take selection for Qwen, Fish Speech (local Python) and Chatterbox JS.
// Direct calls without --engine keep the original Chatterbox JS script behaviour.
//   node scripts/voice-js/make_voice.mjs --lines assets/audio/lines.json --config '{...}'
// Same job as scripts/voice/make_voice_chatterbox.py:
// - the voice sample: Kokoro (kokoro-js) reading our own text as am_adam, as it is (pitch 1: a sample pitched with
//   Rubber Band gave every cloned line its metallic edge; the narrator's finished lines are pitched up instead,
//   docs/audio.md "shift", blockrig/src/cli/voice.mjs);
// - every line: Chatterbox (scripts/voice-js/chatterbox.mjs) copying that one sample (one narrator), emotion from
//   `exaggeration`, then tempo and loudness per emotion (ffmpeg), up to `takes` takes;
// - every take checked with Whisper (Transformers.js): the words must match the script (letter by letter), and the
//   pitch must stay near the narrator's; the best take ships, with word times for the captions.
// Also: real breaths at commas and stops (commaPause / stopPause). Not ported: per-word clarity scores (Transformers.js
// gives no word probabilities; CFG plus the letter-level word match carries that job).
// Every decision (moods, voices, take judging, pitch, pauses, word times) is BlockRig's (blockrig/voice), tested
// there; this script runs the models. Takes record `yin: 2`: their pitch comes from BlockRig's fixed YIN (the old
// tracker read ~7% low), so npm run check never compares the two.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import {qwenVersion,qwenBatch} from "./qwen.mjs";
import {fishVersion, fishBatch, requireFish, renderFish} from "./fish.mjs";
import { emotionSettings, moodOf, voiceOf as voiceFor, judgeTake, maxTakeSeconds, medianPitch, whisperWords, addPauses, encodeWav, pitchReport } from "blockrig/voice";
import { dialogueGroups } from "blockrig/voice";
import { perform } from "./perform.mjs";
import { fromProject } from "../project.mjs";

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const cfg = { voice: "am_adam", pitch: 1, exaggeration: 0.6, cfg: 0.5, tempo: 1.12, takes: 8,
  prompt: "In this world, everybody plays the game. Even the bakery hides a secret in its receipts. Kids learn it before they can read. And me? I'm ranked last. Tonight is the final.",
  ...JSON.parse(arg("--config") || "{}") };
const useFish = arg("--engine")==="fish-speech";
const useQwen=arg("--engine")==="qwen3-tts";
if(useQwen)cfg.expressive??=3;
if(useFish)cfg.expressive??=5;
if(cfg.expressive!=null && (!Number.isInteger(cfg.expressive)||cfg.expressive<(useQwen?1:5)||cfg.expressive>10))
  throw Error("Expected 1–10 Qwen or 5–10 other expressive takes");
// VOICE_ONLY=s03,s07 re-voices just those lines (the others keep their takes)
const only = process.env.VOICE_ONLY ? new Set(process.env.VOICE_ONLY.split(",")) : null;
const lines = JSON.parse(fs.readFileSync(arg("--lines"), "utf8")).filter((l) => !only || only.has(l.id));
// the moods (one voice sample; emotion = performance strength, tempo within 5%, loudness), with docs/audio.md's
// exaggeration / cfg for neutral and its "panic" overrides
// the narrator's speed comes from "shift" (one resample, after), so its takes get only the mood's own tempo: a second
// time-stretch was part of the synthetic edge
// a speaker's own speed (a standard old voice talks slower) scales the mood's tempo
const EMO = (mood, who) => { const e = emotionSettings(mood, cfg.shift && who === "narrator" ? { ...cfg, tempo: 1 } : cfg), k = (cfg.voices ?? {})[who]?.tempo ?? 1; return Math.abs(k - 1) > 1e-3 ? { ...e, tempo: +(e.tempo * k).toFixed(4) } : e; };

const readPcm = (file, sr) => { const b = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(sr), "pipe:1"], { maxBuffer: 1e9 }); return new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4); };
const writeWav = (file, x, sr) => fs.writeFileSync(file, encodeWav(x, sr));
const ff = (src, dst, af, sr = 48000) => execFileSync("ffmpeg", ["-y", "-v", "error", "-i", src, "-af", af, "-ar", String(sr), "-ac", "1", dst]);
const pitch = (x) => medianPitch(x, 16000);
const PAUSES = { commaPause: cfg.commaPause ?? 0.22, stopPause: cfg.stopPause ?? 0.4 };

// Take cache: a line is voiced again only when what it is made from changes (its text, its voice sample, its mood's
// settings, the pauses, the number of takes); VOICE_ONLY forces lines. Saves the long CPU runs for unchanged lines.
const VOICES = cfg.voices ?? {}, voiceOf = (L) => voiceFor(L, VOICES);
const takeOf = (l) => { try { return JSON.parse(fs.readFileSync(l.out + ".json", "utf8")); } catch { return null; } };
const runs = cfg.expressive ? dialogueGroups(lines) : [];
const runOf = new Map(runs.flatMap(group=>group.map(line=>[line,group])));
const takeKey = (L) => { const who = voiceOf(L), mood = moodOf(L);
  return crypto.createHash("sha1").update(JSON.stringify({ v: 2, ...(useQwen ? {qwen:qwenVersion} : {}), ...(useFish ? {fish:fishVersion} : {}), ...(cfg.expressive ? { review: 3, expressive: cfg.expressive, group: runOf.get(L), shift:cfg.shift } : {}), text: L.text, voice: who === "narrator" ? { voice: cfg.voice, pitch: cfg.pitch } : VOICES[who], prompt: cfg.prompt, mood, emo: EMO(mood, who), pauses: PAUSES, takes: cfg.takes })).digest("hex").slice(0, 16); };
const cached = (L) => !only && takeOf(L)?.key === takeKey(L) && fs.existsSync(L.out);
const todo = cfg.expressive ? runs.filter(g=>g.some(l=>!cached(l))).map(g=>g[0]) : lines.filter((L) => !cached(L));
if (!cfg.expressive && todo.length < lines.length) console.log(`${lines.length - todo.length} line(s) unchanged since they were voiced: kept (VOICE_ONLY=<ids> forces them)`);
// nothing to voice and nobody off their voice's pitch: done without loading any model
const pitchOutliers = () => pitchReport(ALL0.map((l) => { const m = takeOf(l); return { id: l.id, speaker: l.speaker, mood: moodOf(l), pitch: m?.yin >= 2 ? m.pitch : 0 }; }), VOICES).outliers;
const ALL0 = JSON.parse(fs.readFileSync(arg("--lines"), "utf8"));
if (!todo.length && !pitchOutliers().length) { console.log("every line is voiced and up to date"); process.exit(0); }

const runtime=useFish ? requireFish() : null;
const { KokoroTTS } = useQwen?{}:await fromProject("kokoro-js");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "voice-js-"));
try {
console.log(useQwen ? "Preparing Qwen3-TTS CustomVoice..." : useFish ? "Preparing Fish Speech S2 Pro with Kokoro speaker references..." :
  "loading Kokoro, Chatterbox and Whisper (ONNX, CPU)...");
const kokoro = useQwen?null:await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "fp32", device: "cpu" });
const chatter=useFish||useQwen?null:await import("./chatterbox.mjs");
const cb=useFish||useQwen?null:await chatter.loadChatterbox();
const refs=new Map();
const qwen=useQwen?qwenBatch(tmp,cfg,voiceOf):null;
qwen?.prepare(todo.map(line=>runOf.get(line)));
const fish=useFish?fishBatch(tmp,cfg,refs,voiceOf,batch=>renderFish(runtime,tmp,batch)):null;
if(fish){
  for(const who of new Set(lines.map(voiceOf)))await useVoice(who);
  fish.prepare(todo.map(line=>runOf.get(line)));
}
const { pipeline, env } = await fromProject("@huggingface/transformers");
env.cacheDir = path.join(os.homedir(), ".cache", "transformers-js");
const asr = await pipeline("automatic-speech-recognition", "onnx-community/whisper-small.en_timestamped", { dtype: "fp32", ...(useQwen?{session_options:{intraOpNumThreads:Math.min(6,os.availableParallelism())}}:{}) });
// the voice samples: the narrator's (every line), or a speaker's own from cfg.voices (dialogue: Mom, Dad...)
async function useVoice(who) {
  if(useQwen||refs.has(who))return;
  const v = who === "narrator" ? { voice: cfg.voice, pitch: cfg.pitch } : VOICES[who];
  const k = await kokoro.generate(cfg.prompt, { voice: v.voice, speed: 0.95 });
  fs.writeFileSync(`${tmp}/k.wav`, Buffer.from(k.toWav()));
  const file=useFish?path.join(tmp,"ref-"+refs.size+".wav"):path.join(tmp,"prompt.wav");
  ff(`${tmp}/k.wav`, file, Math.abs(v.pitch - 1) > 1e-3 ? `rubberband=pitch=${v.pitch}:formant=shifted` : "anull", useFish?24000:chatter.SR);
  if(useFish)refs.set(who,file);
  else await cb.setVoice(readPcm(file,chatter.SR));
}
lines.sort((a, b) => voiceOf(a).localeCompare(voiceOf(b))); todo.sort((a, b) => voiceOf(a).localeCompare(voiceOf(b)));
// each voice = what npm run check measures: the median pitch of that voice's lines already voiced (when VOICE_ONLY
// re-voices a few), else its prompt's own pitch
const ALL = JSON.parse(fs.readFileSync(arg("--lines"), "utf8"));
// `round` shifts the seeds, so a line voiced again gets new takes
async function voiceLine(L, refPitch, round = 0) {
  const mood = moodOf(L), emo = EMO(mood, voiceOf(L));
  let best = null;
  for (let take = 0; take < cfg.takes; take++) {
    // a runaway take (Chatterbox without CFG sometimes loses the text and babbles) stops early: ~2.5 words/s, x1.8, 25 speech tokens/s
    const maxSec = maxTakeSeconds(L.text);
    const t0 = Date.now(), raw = await cb.speak(L.text, { exaggeration: emo.ex, cfg: emo.cfg, seed: 1000 + (take + round * cfg.takes) * 7919 + L.text.length, maxTokens: Math.round(maxSec * 25) });
    writeWav(`${tmp}/raw.wav`, raw, chatter.SR);
    // tempo and loudness for the emotion (never pitch): exactly what ships
    ff(`${tmp}/raw.wav`, `${tmp}/take.wav`, [Math.abs(emo.tempo - 1) > 1e-3 ? `atempo=${emo.tempo}` : null, `silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_threshold=-45dB:stop_duration=0.25`, `loudnorm=I=${-16 + emo.gain}:TP=-1.5:LRA=7`].filter(Boolean).join(","));
    const pcm = readPcm(`${tmp}/take.wav`, 16000), heard = await asr(pcm, { return_timestamps: "word" });
    const hz = pitch(pcm), dur = pcm.length / 16000;
    // words first, then one voice (the same pitch limits as npm run check), then length (babble hits the cap)
    const j = judgeTake({ text: L.text, heard: heard.text, pitch: hz, refPitch, mood, duration: dur }), match = j.match, score = j.score;
    console.log(`  ${L.id} take ${take}: match ${match.toFixed(2)} pitch ${hz.toFixed(0)} Hz ${dur.toFixed(2)}s (${((Date.now() - t0) / 1000).toFixed(1)}s)  "${heard.text.trim()}"`);
    if (!best || score > best.score) { best = { score, match, hz, dur, heard }; fs.copyFileSync(`${tmp}/take.wav`, L.out); }
    if (j.ok) break;
  }
  // breaths at commas and stops, in the shipped 48 kHz file
  const shipped = readPcm(L.out, 48000), b = addPauses(shipped, 48000, whisperWords(L.text, best.heard.chunks ?? [], shipped, 48000), PAUSES);
  if (b.added) writeWav(L.out, b.x, 48000);
  const duration = b.x.length / 48000;
  fs.writeFileSync(L.out + ".json", JSON.stringify({ duration: +duration.toFixed(3), engine: "chatterbox-js", voice: voiceOf(L), emotion: mood, match: +best.match.toFixed(3), pitch: +best.hz.toFixed(1), yin: 2, key: takeKey(L), words: b.words }));
  console.log(`${L.id}  chatterbox-js ${mood.padEnd(8)} match ${best.match.toFixed(2)}  ${best.hz.toFixed(0).padStart(4)} Hz  ${duration.toFixed(2)}s  ${b.added ? "+" + b.added + " pause " : ""}${L.text}`);
}

const rejected=[];
let current = null, refPitch = 0;
for (const L of todo) {
  if (voiceOf(L) !== current) {
    current = voiceOf(L); await useVoice(current);
    // (only takes measured with the same pitch tracker: yin 2)
    const voiced = ALL.filter((l) => voiceOf(l) === current && !only?.has(l.id)).map((l) => { const m = takeOf(l); return m?.yin >= 2 ? m.pitch || 0 : 0; }).filter(Boolean).sort((a, b) => a - b);
    refPitch = voiced.length >= 3 ? voiced[voiced.length >> 1] : useQwen ? 0 : pitch(readPcm(refs.get(current)??`${tmp}/prompt.wav`, 16000));
    console.log(useQwen&&!refPitch?current+" using native preset pitch":`${current} pitch ${refPitch.toFixed(0)} Hz${voiced.length >= 3 ? " (median of its other lines)" : ""}`);
  }
  if(cfg.expressive){
    try { await perform(runOf.get(L),refPitch,{cfg,base:EMO(moodOf(L),current),cb,fish,qwen,asr,readPcm,ff,tmp,
      voiceOf,takeKey,pauses:PAUSES,kokoro}); }
    catch(e){
      if(!useQwen || !e.message.includes("no clear in-range reading"))throw e;
      rejected.push(e.message);
    }
  }else await voiceLine(L, refPitch);
}

if(rejected.length)throw Error(rejected.join("\n"));
// one voice per speaker, as npm run check measures it: takes were judged against the voice sample (or the other
// lines), but the check compares each take with the median of the finished ones, and the two can disagree. Lines
// that are off their voice's median are voiced once more against it (new seeds); a better take replaces the old.
const report = pitchReport(ALL.map((l) => { const m = takeOf(l); return { id: l.id, speaker: l.speaker, mood: moodOf(l), pitch: m?.yin >= 2 ? m.pitch : 0 }; }), VOICES);
const again = report.outliers.filter((o) => lines.some((l) => l.id === o.id));
if (cfg.expressive && again.length) {
  const retried=new Set();
  for(const o of again){
    const line=lines.find(l=>l.id===o.id), run=runOf.get(line);
    if(!run || retried.has(run))continue;
    retried.add(run);
    if(current!==o.voice){current=o.voice;await useVoice(current);}
    await perform(run,o.median,{cfg,base:EMO(moodOf(line),current),cb,fish,qwen,asr,readPcm,ff,tmp,
      voiceOf,takeKey,pauses:PAUSES,kokoro});
  }
}
if (!cfg.expressive && again.length) {
  console.log(`re-voicing ${again.length} line(s) off their voice's median pitch: ${again.map((o) => `${o.id} ${(o.off * 100).toFixed(0)}%`).join(", ")}`);
  current = null;
  for (const o of again.sort((a, b) => a.voice.localeCompare(b.voice))) {
    const L = lines.find((l) => l.id === o.id), before = takeOf(L);
    if (o.voice !== current) { current = o.voice; await useVoice(current); }
    fs.copyFileSync(L.out, `${tmp}/keep.wav`); fs.copyFileSync(L.out + ".json", `${tmp}/keep.json`);
    await voiceLine(L, o.median, 1);
    const after = takeOf(L), offBefore = Math.abs(before.pitch / o.median - 1), offAfter = Math.abs(after.pitch / o.median - 1);
    // keep the new take only if it says the line as well and sits closer to the voice
    if (after.match < before.match - 1e-9 || offAfter >= offBefore) { fs.copyFileSync(`${tmp}/keep.wav`, L.out); fs.copyFileSync(`${tmp}/keep.json`, L.out + ".json"); console.log(`  ${L.id}: kept the first take`); }
  }
}
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
