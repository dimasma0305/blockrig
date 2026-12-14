// Christmas CTF performance. Keep the melody of each take. Shift whole
// recordings in pitch and time, with a deliberate register break at "Ara ara".
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { medianPitch, encodeWav } from "blockrig/voice";

const read = path => JSON.parse(fs.readFileSync(path, "utf8"));
const root = "assets/audio/", base = root + "untuned/";
const timing = read(root + "timings.json");
const hash = data => createHash("sha256").update(data).digest("hex");
const sr = 48000;
const pcm = (file,filter,rate) => {
  const b = execFileSync("ffmpeg",["-nostdin","-v","error","-i",file,"-af",filter,"-ar",String(rate),"-ac","1","-f","f32le","pipe:1"]);
  return new Float32Array(b.buffer,b.byteOffset,b.length/4);
};

// Desired centre frequency and speaking rate relative to the rendered take.
const delivery = {
  wtf:[310,1.12], list:[275,1.1], wish:[305,1.13], stats:[292,1.12], team:[319,1.12],
  me:[250,1.12], capture:[226,1.07], punch:[237,1.14],
  ara:[176,.94], ask:[186,.98],
};
const save = (file,data) => fs.writeFileSync(file,JSON.stringify(data,null,1));
fs.mkdirSync(base,{recursive:true});
for (const [id,[target,speed]] of Object.entries(delivery)) {
  const file = root + id + ".wav",original = base + id + ".wav";
  const m = read(file + ".json"), clip = timing.clips[id];
  if (!clip || !m.pitch || !m.yin) throw Error("Missing measured take for " + id);
  if (!m.register || m.register !== hash(fs.readFileSync(file))) {
    fs.copyFileSync(file,original);
    save(original+".json",{meta:m,words:clip.sourceWords ?? clip.words,duration:clip.duration});
  }
  const {meta,words,duration} = read(original+".json");
  const ratio = Math.min(1.46,Math.max(.78,target / meta.pitch));
  const filter = ["asetrate="+Math.round(sr*ratio),"aresample=48000:resampler=soxr"];
  if (Math.abs(speed-ratio)>.02) filter.push("atempo="+(speed/ratio).toFixed(5));
  const y = pcm(original,filter.join(","),sr);
  // BlockRig's speech direction compares cue boundaries in milliseconds.
  const ms = t => Math.round(t*1000)/1000;
  const length = ms(y.length/sr);
  const cue = seconds => Math.min(length,ms(seconds * length/duration));
  const adjusted = words.map(w=>({...w,start:cue(w.start),end:w.end==null?undefined:cue(w.end)}));
  const wav = encodeWav(y,sr);
  fs.writeFileSync(file,wav);
  const pitch = medianPitch(pcm(file,"anull",16000));
  timing.clips[id] = {voice:clip.voice,duration:length,words:adjusted};
  save(file+".json",{...meta,duration:length,words:adjusted,pitch,register:hash(wav)});
  console.log(id,Math.round(meta.pitch),"->",Math.round(pitch),"Hz",length.toFixed(2)+"s");
}
save(root+"timings.json",timing);
