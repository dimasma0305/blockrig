// Narration (one clip per shot) + word timings + music sections, from story.json.
//   blockrig voice --music-only   keep the narration, rebuild the music (after changing docs/audio.md "Music")
//   VOICE_ENGINE=chatterbox (expressive, offline on a GPU; see make_voice_chatterbox.py) | kokoro (open model, offline) | edge (Microsoft neural voice, online;
//   ask the user first) | sapi (Windows' built-in voice, offline placeholder). Default: story.voice.engine, else Qwen3-TTS.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { compose, loopOf, scored, writeWav } from "./music.mjs";
import { familyOf, loopSeconds, SCORE_THEMES } from "./music-score.mjs";
import {voiceSettings,voiceConfig} from "./voice-js/settings.mjs";
import {shiftSettings,scaleWords} from "./voice-js/finish.mjs";
import { cueBreath, trimToSpeech, encodeWav, estimateWords, musicSections } from "blockrig/voice";
import path from "node:path";
import { CLI_DIR } from "./project.mjs";

const story = JSON.parse(fs.readFileSync("src/generated/story.json", "utf8"));
const {engine, fish, expressive} = voiceSettings(story.voice);
const cfg=voiceConfig(story.voice,engine);
const qwen=engine==="qwen3-tts";
const outDir = "assets/audio";
fs.mkdirSync(outDir, { recursive: true });
const py = process.platform === "win32" ? "python" : "python3";
// the offline voices (chatterbox, kokoro) run in their own Python environment, made by `npm run setup-voice`
const home = process.env.USERPROFILE || process.env.HOME;
const venvPy = (name) => `${home}/.venvs/${name}/${process.platform === "win32" ? "Scripts/python.exe" : "bin/python"}`;
const voicePy = process.env.VOICE_PY || ["blockrig-voice", "chatterbox"].map(venvPy).find((f) => fs.existsSync(f));
if ((engine === "chatterbox" || engine === "kokoro") && !voicePy) { console.error(`The ${engine} voice is not installed: run npm run setup-voice (or set VOICE_ENGINE=sapi for a placeholder).`); process.exit(1); }
// Fast-paced narration: trim each clip to its speech (TTS pads both ends, which adds up to long gaps between
// lines) and shift the word timings to match. Pauses inside a line ("Rank... last.") are kept. The decisions (where
// the speech is, estimated word times, music sections) are BlockRig's (blockrig/voice), tested there.
const SR = 48000;
function trimClip(file, words, breath) {
  const buf = execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-i", file, "-f", "f32le", "-ac", "1", "-ar", String(SR), "pipe:1"], { maxBuffer: 1e9 });
  const x = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  const t = trimToSpeech(x, SR, words, { quiet: 0.01 }); // about -40 dB under the peak, as ffmpeg's silencedetect was
  const shaped=cueBreath(t.x,SR,t.words,breath?.kind,breath?.samples);
  fs.writeFileSync(file, encodeWav(shaped.x, SR));
  return { duration: +(shaped.x.length/SR).toFixed(3), words: shaped.words };
}

const cues=new Map();
function breathFor(s){
  if(!expressive || !["gasp","sigh","hesitate"].includes(s.breath))return;
  if(!cues.has(s.breath)){
    const file=outDir+"/breaths/"+s.breath+".wav";
    const cue={kind:s.breath};
    if(s.breath!=="hesitate" && fs.existsSync(file)){
      const buf=execFileSync("ffmpeg",["-nostdin","-v","error","-i",file,"-t","1","-f","f32le","-ac","1","-ar",String(SR),"pipe:1"]);
      cue.samples=new Float32Array(buf.buffer,buf.byteOffset,buf.byteLength/4);
      cue.hash=createHash("sha256").update(buf).digest("hex");
    }
    cues.set(s.breath,cue);
  }
  return cues.get(s.breath);
}
const timings = { engine, fps: story.fps, clips: {} };
// --music-only: keep the voiced lines and their timings (assets/audio/timings.json), rebuild only the music
const musicOnly = process.argv.includes("--music-only");
if (musicOnly) {
  if (!fs.existsSync(`${outDir}/timings.json`)) throw new Error("no voice yet: run npm run voice first");
  const previous = JSON.parse(fs.readFileSync(`${outDir}/timings.json`, "utf8"));
  timings.engine = previous.engine;
  timings.clips = previous.clips;
} else {
  // Cached JS takes are already trimmed and faded, with word cues relative
  // to the trimmed audio. Reapplying both operations drifts those cues.
  const previous=fs.existsSync(outDir+"/timings.json") ? JSON.parse(fs.readFileSync(outDir+"/timings.json","utf8")) : {};
  const digest=f=>createHash("sha256").update(fs.readFileSync(f)).digest("hex");
  const cached=new Map();
  if((qwen || fish || engine==="chatterbox-js") && previous.engine===engine){
    for(const [id,clip] of Object.entries(previous.clips??{})){
      const file=outDir+"/"+id+".wav";
      if(fs.existsSync(file)) cached.set(id,{hash:digest(file),clip});
    }
  }
  // Chatterbox loads a large model, so every line is voiced in one run of its own Python environment
  if (engine === "chatterbox") {
    const lines = story.shots.filter((s) => s.narration).map((s) => ({ id: s.id, text: s.say || s.narration, emotion: s.emotion, speaker: s.speaker, out: `${outDir}/${s.id}.wav` }));
    fs.writeFileSync(`${outDir}/lines.json`, JSON.stringify(lines));
    execFileSync(voicePy, [path.join(CLI_DIR, "voice", "make_voice_chatterbox.py"), "--lines", `${outDir}/lines.json`, "--config", JSON.stringify(cfg)], { stdio: ["ignore", "inherit", "ignore"] });
  }
  // Local auditions share word checks and caption timings.
  if (qwen || fish || engine === "chatterbox-js") {
    const manual=expressive && fs.existsSync("docs/delivery.json") ? JSON.parse(fs.readFileSync("docs/delivery.json","utf8")) : {};
    // Cache complete dry takes independently. A rejected audition must not
    // leave the production folder half updated or pitch-shift an old clip twice.
    const dryDir=qwen||fish ? outDir+"/auditions/"+engine : expressive ? outDir+"/auditions" : outDir;
    fs.mkdirSync(dryDir,{recursive:true});
    const lines = story.shots.flatMap((s,idx) => s.narration ? [{
      id:s.id,text:s.say||s.narration,emotion:s.emotion,speaker:s.speaker,out:dryDir+"/"+s.id+".wav",
      ...(expressive ? {idx,location:s.location,continuity:s.continuity,locked:String(s.locked)==="true",
        instruct:s.instruct,intensity:s.intensity,delivery:s.delivery,tones:s.tones,inflection:s.inflection,breath:s.breath,recording:breathFor(s)?.hash,
        connect:s.connect,emphasis:s.emphasis,captions:s.captions,levels:Object.hasOwn(manual,s.id)?manual[s.id]?.emphasis??{}:undefined} : {})
    }] : []);
    const dryList=dryDir+"/lines.json";
    fs.writeFileSync(dryList,JSON.stringify(lines));
    execFileSync(process.execPath, [path.join(CLI_DIR, "voice-js", "make_voice.mjs"), "--lines", dryList, "--engine", engine, "--config", JSON.stringify({...cfg,expressive:expressive||undefined})], { stdio: "inherit" });
    if(expressive){
      fs.writeFileSync(outDir+"/lines.json",JSON.stringify(lines.map(l=>({...l,out:outDir+"/"+l.id+".wav"}))));
      const selected=lines.filter(l=>!process.env.VOICE_ONLY||process.env.VOICE_ONLY.split(",").includes(l.id));
      for(const line of selected){
        const dest=outDir+"/"+line.id+".wav";
        for(const suffix of ["",".json"])fs.copyFileSync(line.out+suffix,dest+suffix);
        cached.delete(line.id);
      }
    }
  }

  for (const s of story.shots) {
    if (!s.narration) continue;
    const out = `${outDir}/${s.id}.wav`;
    if (engine === "edge") {
      execFileSync(py, [path.join(CLI_DIR, "voice", "make_voice_neural.py"), "--text", s.narration, "--out", out, "--style", story.voice?.style || "boy", ...(story.voice?.rate ? [`--rate=${story.voice.rate}`] : []), "--fps", String(story.fps)], { stdio: "inherit" });
      const info = JSON.parse(fs.readFileSync(out + ".json", "utf8"));
      timings.clips[s.id] = { duration: info.duration, words: (info.words || []).map((w) => ({ word: w.word ?? w.text, start: w.start, end: w.end })) };
    } else if (qwen || fish || engine === "chatterbox" || engine === "chatterbox-js") {
      const info = JSON.parse(fs.readFileSync(out + ".json", "utf8"));
      // docs/audio.md "shift: pitch 1.344, tempo 1.232": the narrator's finished lines pitched up and sped up afterwards,
      // the squeaky fast voice of AI story shorts. Done by resampling (pitch and speed together, like a faster tape: no
      // phase vocoder, whose smeared consonants sounded synthetic), then one small atempo for the rest of the speed.
      // Applied once per take (marked in its .json), word times scaled to match.
      const shift = story.voice?.chatterbox?.shift, cast = story.voice?.chatterbox?.voices ?? {};
      if (shift && (shift.targetHz==null || expressive) && !(s.speaker && cast[s.speaker])) {
        const mark = shift.targetHz!=null ? `targetHz ${shift.targetHz} maxPitch ${shift.maxPitch??1.22}` :
          `resample ${shift.pitch ?? 1} tempo ${shift.tempo ?? 1}`;
        if (info.shift !== mark) {
          if (info.shift) throw new Error(`${s.id}: shifted with other settings (${info.shift}); re-voice it (VOICE_ONLY=${s.id})`);
          const tmpOut = out.replace(/.wav$/, ".shift.wav");
          const settings=shiftSettings(out,shift);
          execFileSync("ffmpeg", ["-nostdin", "-y", "-v", "error", "-i", out, "-af", settings.filter, "-ar", "48000", "-ac", "1", tmpOut], { stdio: ["ignore", "pipe", "pipe"], timeout: 600000 });
          fs.renameSync(tmpOut, out);
          if(shift.targetHz!=null) info.voiceShift=settings;
          Object.assign(info, { shift: mark, duration: +(info.duration / settings.tempo).toFixed(3), words: scaleWords(info.words??[],settings.tempo) });
          fs.writeFileSync(out + ".json", JSON.stringify(info));
        }
      }
      timings.clips[s.id] = { duration: info.duration, words: info.words, voice: info.engine };
    } else if (engine === "kokoro") {
      const kv = {...story.voice?.kokoro,...(story.voice?.engine==="qwen3-tts"?{voice:cfg.voice}:{})};
      execFileSync(voicePy, [path.join(CLI_DIR, "voice", "make_voice_kokoro.py"), "--text", s.narration, "--out", out, "--fps", String(story.fps),
        ...(kv.voice ? ["--voice", kv.voice] : []), ...(kv.speed ? ["--speed", String(kv.speed)] : []), ...(kv.pitch ? ["--pitch", String(kv.pitch)] : [])], { stdio: ["ignore", "ignore", "inherit"] });
      const info = JSON.parse(fs.readFileSync(out + ".json", "utf8"));
      timings.clips[s.id] = { duration: info.duration, words: estimateWords(s.narration, info.phrases, info.duration), estimated: true };
    } else {
      execFileSync(py, [path.join(CLI_DIR, "voice", "make_voice.py"), "--text", s.narration, "--out", out, "--fps", String(story.fps), "--pitch", "1.5", "--rate", "4"], { stdio: ["ignore", "ignore", "inherit"] });
      const info = JSON.parse(fs.readFileSync(out + ".json", "utf8"));
      timings.clips[s.id] = { duration: info.duration, words: estimateWords(s.narration, info.phrases, info.duration), estimated: true };
    }
    const prev=cached.get(s.id);
    if(prev && prev.hash===digest(out)){
      const {duration,sourceWords,words}=prev.clip;
      Object.assign(timings.clips[s.id],{duration,words:sourceWords??words});
    }else Object.assign(timings.clips[s.id], trimClip(out, timings.clips[s.id].words,breathFor(s)));
    console.log(`${s.id}  ${timings.clips[s.id].duration.toFixed(2)}s  ${s.narration}`);
  }
}

// total length -> music sections (theme "none" is a silent stretch: no music)
const { total, sections } = musicSections(story, Object.fromEntries(Object.entries(timings.clips).map(([id, c]) => [id, c.duration])));
timings.music = sections.map((m) => {
  if (m.silent) return { theme: "none", file: null, from: m.from, to: m.to };
  const file = `${outDir}/music-${m.index}.wav`;
  // a scored theme is a short seamless loop that the players repeat (loop: true); the hand-written ones play once
  let loop = loopOf(m.theme, m.index + 1);
  // a variant of a family (town, town-tense...) is the same song: start at the bar the song has reached by this section,
  // so the tune carries on through the mood changes instead of starting over (rotating a seamless loop keeps it seamless)
  const sc = scored(m.theme), fam = sc && familyOf(sc.theme);
  if (loop && SCORE_THEMES.some((t) => t !== fam && familyOf(t) === fam)) {
    const bar = loopSeconds(sc.theme) / 8, k = Math.round(m.from / bar) % 8, off = Math.round(k * bar * SR) % loop[0].length;
    loop = loop.map((x) => { const y = new Float32Array(x.length); y.set(x.subarray(off)); y.set(x.subarray(0, off), x.length - off); return y; });
  }
  const drop = m.theme === "phonk" || m.theme === "phonk-130";
  writeWav(file, loop ?? compose(m.theme, m.to - m.from + (drop ? 0 : 1.5), m.index + 1));
  return { theme: m.theme, file: file.replace(/^assets\//, ""), from: m.from, to: m.to, ...(loop ? { loop: true } : {}), ...(drop ? { gain: 2.2 } : {}) };
});
timings.total = total;
fs.writeFileSync(`${outDir}/timings.json`, JSON.stringify(timings, null, 1));
console.log(`total ${total.toFixed(2)}s, music: ${timings.music.map((m) => `${m.theme} ${m.from.toFixed(1)}-${m.to.toFixed(1)}`).join(", ")}`);
if(!musicOnly && (expressive || fs.existsSync("docs/delivery.json"))) await import("./direct.mjs");
