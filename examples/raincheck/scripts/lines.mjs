import {execFileSync} from "node:child_process";
import fs from "node:fs";

const dir="out/auditions";
fs.mkdirSync(dir,{recursive:true});
fs.mkdirSync("assets/audio",{recursive:true});
// Keep Kokoro's native runtime in a separate process from Chatterbox.
if(process.argv.includes("--reference")){
  const {KokoroTTS}=await import("kokoro-js");
  const voice=await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX",{dtype:"q8",device:"cpu"});
  const ref=await voice.generate("Oh, hey! Come here, come here. I've got something to show you. Are you ready? Okay, watch this!",{voice:"af_bella",speed:1.03});
  fs.writeFileSync(dir+"/ref.wav",Buffer.from(ref.toWav()));
}else{
  const story=JSON.parse(fs.readFileSync("src/generated/story.json","utf8"));
  const takes=story.shots.filter(s=>s.narration);
  if(!fs.existsSync(dir+"/ref.wav"))execFileSync(process.execPath,["scripts/lines.mjs","--reference"],{stdio:"inherit"});
  const {record}=await import("./acting.mjs");
  await record(dir,takes);
  for(const {id} of takes){
    execFileSync("ffmpeg",["-v","error","-y","-i",dir+"/"+id+".wav","-af","adelay=90:all=1","-ar","48000","assets/audio/"+id+".wav"]);
  }
}
