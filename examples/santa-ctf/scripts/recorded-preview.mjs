// Reuse the picture from the approved POV pass. Never feed that film's old
// audio back to the mixer. Keep the Fish takes and the Studio project intact.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {createTimeline} from "blockrig/video";
import {reviewVoiceShift} from "blockrig/voice";

const json=file=>JSON.parse(fs.readFileSync(file,"utf8"));
const pkg=fileURLToPath(import.meta.resolve("blockrig/package.json"));
const cli=path.resolve(path.dirname(pkg),json(pkg).bin.blockrig);
const fish="out/voice-films/fish-speech/assets";
const timings=json(fish+"/audio/timings.json");
delete timings.foley;
const story=json("src/generated/story.json");
const T=createTimeline(story,timings);
const smooth=process.argv.includes("--smooth");
const work=smooth?"out/smooth-voice":"out/recorded-sfx";
function copy(file,to){
  fs.mkdirSync(path.dirname(work+"/"+to),{recursive:true});
  fs.copyFileSync(file,work+"/"+to);
}
for(const name of ["src/generated/story.json","scripts/foley.mjs"])copy(name,name);
for(const file of [...T.SHOTS.map(s=>s.audio),...timings.music.map(m=>m.file)].filter(Boolean))
  copy(fish+"/"+file,"assets/"+file);
if(smooth){
  const dir="assets/audio/performances/";
  const take=json(dir+"alone.json");
  const pcm=file=>{
    const data=execFileSync("ffmpeg",["-v","error","-i",dir+file,"-ar","48000","-ac","1","-f","f32le","pipe:1"]);
    return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
  };
  const x=pcm("alone.wav"),check=reviewVoiceShift(pcm("alone-dry.wav"),x,48000,take.plan);
  if(!check.ok || take.match<.95)throw Error("Review the final Kai take");
  const shot=T.byId("alone");
  timings.clips.alone={voice:"fish-speech",directed:true,duration:x.length/48000,words:take.words};
  const updated=createTimeline(story,timings);
  if(updated.TOTAL_FRAMES!==T.TOTAL_FRAMES || updated.SHOTS.some((s,i)=>s.startFrame!==T.SHOTS[i].startFrame))
    throw Error("The ending no longer matches the locked picture");
  copy(dir+"alone.wav","assets/"+shot.audio);
  fs.writeFileSync(work+"/review.json",JSON.stringify(check,null,2));
}
const sfx=json("assets/manifest.json").sfx;
for(const entry of Object.values(sfx))if(entry.file){
  const file="assets/audio/sfx/"+path.basename(entry.file);
  copy(file,file);
}
fs.writeFileSync(work+"/assets/manifest.json",JSON.stringify({sfx}));
fs.writeFileSync(work+"/assets/audio/timings.json",JSON.stringify(timings));
execFileSync(process.execPath,[cli,"render","--no-roblox","--audio-only","--wav"],{cwd:work,stdio:"inherit"});
execFileSync(process.execPath,["scripts/dream.mjs","--recorded",work+"/out/"+story.slug+"-cc0-mix.wav",...(smooth?["--smooth"]:[])],{stdio:"inherit"});
if(smooth)process.exit(0);

// Embed metadata so the comparison works from disk with no local server.
const credits=json(work+"/assets/credits.json"), report=json(work+"/out/foley.json");
const first=new Map();
for(const event of report.events.sort((a,b)=>a.sample-b.sample)){
  for(const name of event.sources)if(!first.has(name)){
    const at=event.sample/report.rate;
    first.set(name,{...credits["sfx/"+name],name,at,shot:event.shot??T.shotAt(at).shot.id});
  }
}
const html=fs.readFileSync(new URL("./sound-review.html",import.meta.url),"utf8");
fs.writeFileSync(work+"/listen.html",html.replace("__RECORDINGS__",()=>JSON.stringify([...first.values()]).replaceAll("<","\\u003c")));
console.log(work+"/listen.html");
