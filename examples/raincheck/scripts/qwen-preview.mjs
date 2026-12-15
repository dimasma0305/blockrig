// Build a disposable render workspace for the selected Qwen audition.
// It uses the original picture direction and computes new word and mouth timing.
import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
const preset=process.argv[2];
if(!/^[a-z_]+-\d+$/.test(preset??"")) throw Error("Supply a reviewed preset, e.g. vivian-42");
const takes=path.resolve("out/qwen",preset);
const report=JSON.parse(fs.readFileSync(path.join(takes,"report.json"),"utf8"));
const dest=path.resolve("out/qwen","preview-"+preset);
fs.mkdirSync(dest,{recursive:true});
for(const src of ["src","docs","assets/audio/sfx","assets/cc0","assets/manifest.json","assets/reactions.json",
  "scripts/foley.mjs","scripts/master.mjs","scripts/avatar.mjs","scripts/sync.mjs",
  "remotion.config.ts","tsconfig.json","package.json","package-lock.json"]){
  fs.cpSync(src,path.join(dest,src),{recursive:true});
}
const modules=path.join(dest,"node_modules");
if(!fs.existsSync(modules))fs.symlinkSync(path.resolve("node_modules"),modules,"junction");
for(const row of report){
  if(!/^[a-z]+$/.test(row.id)||row.preset!==preset)throw Error("Invalid take report");
  const src=path.join(takes,row.id+"-matched.wav");
  const output=path.join(dest,"assets/audio",row.id+".wav");
  execFileSync("ffmpeg",["-v","error","-y","-i",src,"-af","adelay=90:all=1","-ar","48000",output]);
}
execFileSync(process.execPath,["scripts/sync.mjs"],{cwd:dest,stdio:"inherit"});
const file=path.join(dest,"assets/audio/timings.json");
const timings=JSON.parse(fs.readFileSync(file,"utf8"));
timings.engine="qwen3-tts";
for(const clip of Object.values(timings.clips))clip.voice=preset.split("-")[0];
fs.writeFileSync(file,JSON.stringify(timings,null,2));
console.log("Prepared",dest);
