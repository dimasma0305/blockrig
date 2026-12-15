import fs from "node:fs";
import os from "node:os";
import {execFileSync} from "node:child_process";
import {pipeline,env} from "@huggingface/transformers";
import {whisperWords,encodeWav} from "blockrig/voice";
env.cacheDir=os.homedir()+"/.cache/transformers-js";
const mouthOnly=process.argv.includes("--mouth");
const timing=mouthOnly?JSON.parse(fs.readFileSync("assets/audio/timings.json","utf8")):null;
const asr=mouthOnly?null:await pipeline("automatic-speech-recognition","onnx-community/whisper-small.en_timestamped",{dtype:"fp32"});
const clips={};
const story=JSON.parse(fs.readFileSync("src/generated/story.json","utf8"));
for(const {id,narration:text} of story.shots){
 if(!text)continue;
 const file="assets/audio/"+(timing?.clips[id]?.directed?"directed/":"")+id+".wav";
 const decode=rate=>new Float32Array(Uint8Array.from(execFileSync("ffmpeg",["-loglevel","error","-i",file,"-ar",String(rate),"-ac","1","-f","f32le","-"])).buffer);
 const heard=mouthOnly?null:await asr(decode(16000),{return_timestamps:"word"});
 const pcm=decode(48000), words=mouthOnly?timing.clips[id].words:whisperWords(text,heard.chunks,pcm,48000);
 if(heard)console.log(id,heard.text,words);
 const mouth=[];
 for(let i=0;i<pcm.length;i+=48000/story.fps){
  const part=pcm.slice(Math.max(0,i-650),i+1800);
  mouth.push(+Math.min(1,4.7*Math.sqrt(part.reduce((v,x)=>v+x*x,0)/part.length)).toFixed(3));
 }
 if(mouthOnly){timing.clips[id].mouth=mouth;continue;}
 clips[id]={duration:pcm.length/48000,words,mouth,voice:"af_bella"};
 fs.writeFileSync(file,Buffer.from(encodeWav(pcm,48000)));
}
fs.writeFileSync("assets/audio/timings.json",JSON.stringify(timing??{engine:"chatterbox-js",fps:story.fps,clips,music:[]},null,2));
