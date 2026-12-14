// Offline narration direction for an existing production. Always start from
// the source clips so revisions can be replayed or undone without revoicing.
import {voiceSettings} from "./voice-js/settings.mjs";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { directSpeech, encodeWav, planPerformance } from "blockrig/voice";

const read=file=>JSON.parse(fs.readFileSync(file,"utf8"));
import {createTimeline,directStory} from "blockrig/video";
const config=fs.existsSync("docs/delivery.json") ? read("docs/delivery.json") : {};
const story=fs.existsSync("src/generated/story.json") ? read("src/generated/story.json") : {};
const performances=new Map(story.shots && voiceSettings(story.voice).expressive ?
  story.shots.filter(s=>s.narration).map(s=>[s.id,planPerformance(s)]) : []);
const file="assets/audio/timings.json", timing=read(file), sr=48000;
if(timing.placeholder) throw new Error("Run blockrig voice before directing a performance");
const outputs=[], report={};
const auto=process.argv.includes("--auto") ? directStory(createTimeline(story,timing)).delivery : {};
for(const [id,clip] of Object.entries(timing.clips)){
  const source=clip.sourceWords??clip.words;
  delete clip.directed;
  delete clip.sourceWords;
  clip.words=source;
  const plan=Object.hasOwn(config,id)?config[id]:performances.get(id)??auto[id];
  if(!plan) continue;
  const input="assets/audio/"+id+".wav";
  const sha256=createHash("sha256").update(fs.readFileSync(input)).digest("hex");
  const fixed=plan.starts!=null || plan.moves!=null;
  if(fixed && !plan.sha256) throw new Error(id+": fixed edits need the take sha256 from out/delivery.json");
  const matched=!fixed || plan.sha256===sha256;
  if(!matched) console.warn(id+": replacement take, skipping old word markers and silence edits");
  const buf=execFileSync("ffmpeg",["-nostdin","-v","error","-i",input,"-ac","1","-ar",String(sr),"-f","f32le","pipe:1"],{maxBuffer:64*1024**2});
  const x=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4);
  if(Math.abs(x.length/sr-clip.duration)>.001) throw new Error(id+": stale clip duration, refresh voice timings");
  const take=directSpeech(x,sr,source,matched ? plan : {emphasis:plan.emphasis});
  outputs.push([id,encodeWav(take.x,sr)]);
  Object.assign(clip,{sourceWords:source,words:take.words,directed:true});
  report[id]={sha256,matched,samples:x.length,gain:take.gain,words:take.words};
}
for(const id of Object.keys(config)) if(!timing.clips[id]) console.warn(id+": no recording for delivery cue");
fs.mkdirSync("out",{recursive:true});
fs.mkdirSync("assets/audio/directed",{recursive:true});
for(const [id,bytes] of outputs) fs.writeFileSync("assets/audio/directed/"+id+".wav",bytes);
fs.writeFileSync(file,JSON.stringify(timing,null,1));
fs.writeFileSync("out/delivery.json",JSON.stringify(report,null,2));
console.log("Directed "+outputs.length+" lines. Kept the originals, shot lengths and music. See out/delivery.json.");
