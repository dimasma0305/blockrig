// The same local recording used by examples/ctf. Keep all media out of Git.
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {createTimeline} from "blockrig/video";

const source="../ctf/out/amv/insvnia.webm";
const file="assets/audio/timings.json";
const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const timing=read(file);
const T=createTimeline(read("src/generated/story.json"),timing);
const cue=timing.music.find(m=>Math.abs(m.from-T.byId("spark").start)<.001);
if(!cue)throw Error("Run blockrig voice --music-only to build the spark cue.");
if(!fs.existsSync(source)){
  console.warn("Local INSVNIA edit missing. Keeping the generated guide.");
}else{
  const drop=T.byId("lap").start;
  const start=17.30-(drop-cue.from);
  const duration=T.TOTAL-cue.from;
  const run=(cmd,args)=>execFileSync(cmd,["-v","error",...args],{encoding:"utf8"});
  const seconds=path=>Number(run("ffprobe",["-show_entries","format=duration","-of","csv=p=0",path]));
  if(seconds(source)<start+duration)throw Error("Recording ends before the final pose.");
  const mix="audio/aurora.wav";
  run("ffmpeg",["-nostdin","-y","-ss",String(start),"-i",source,"-t",String(duration),
    "-vn","-ac","2","-ar","48000","-af",
    "afade=t=in:d=0.28,afade=t=out:st="+(duration-.55)+":d=0.55","assets/"+mix]);
  if(Math.abs(seconds("assets/"+mix)-duration)>.01)throw Error("Check aurora.wav duration.");
  Object.assign(cue,{file:mix,gain:5.35,to:T.TOTAL});
  timing.total=T.TOTAL;
  fs.writeFileSync(file,JSON.stringify(timing,null,1));
  console.log("Aura Farming drops at "+drop.toFixed(3)+"s. End "+T.TOTAL.toFixed(3)+"s.");
}
