// Read the opening from Santa's unpitched Kokoro voice. Short breaths
// separate the words that Chatterbox ran together on the wish list.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {encodeWav, matchScore, medianPitch, trimToSpeech, whisperWords} from "blockrig/voice";

const json=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const root="assets/audio/";
const {voice}=json("src/generated/story.json").voice.chatterbox.voices.santa;
const readings={
  wtf:["What... the fuck?!",1.12],
  list:["Who put...",1.12],
  wish:["Mommy, fine shit!",1.04],
  stats:["With maxed out motherly instincts!",1.12],
};
// Leave changed dialogue to the regular voice pass.
const lines=json(root+"lines.json").filter(({id,speaker,text})=>
  speaker==="santa" && Object.hasOwn(readings,id) && matchScore(text,readings[id][0])===1);
const raw=id=>root+"pickup-"+id+".wav";

// Keep the two ONNX runtimes in separate processes.
if(process.argv.includes("--speak")){
  const {KokoroTTS}=await import("kokoro-js");
  const model=await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX",{dtype:"fp32",device:"cpu"});
  for(const {id} of lines){
    const [line,speed]=readings[id];
    const take=await model.generate(line,{voice,speed});
    fs.writeFileSync(raw(id),Buffer.from(take.toWav()));
  }
}else if(lines.length){
  execFileSync(process.execPath,[fileURLToPath(import.meta.url),"--speak"]);
  const {env,pipeline}=await import("@huggingface/transformers");
  env.cacheDir=path.join(os.homedir(),".cache","transformers-js");
  const asr=await pipeline("automatic-speech-recognition","onnx-community/whisper-small.en_timestamped",{dtype:"fp32"});
  const timing=json(root+"timings.json");
  const ready=[];
  for(const {id,text,out} of lines){
    const pcm=(sr,filter="anull")=>{
      const b=execFileSync("ffmpeg",["-nostdin","-v","error","-i",raw(id),"-af",filter,"-ar",String(sr),"-ac","1","-f","f32le","pipe:1"]);
      return new Float32Array(b.buffer,b.byteOffset,b.length/4);
    };
    const sample=pcm(16000), heard=await asr(sample,{return_timestamps:"word"});
    const match=matchScore(text,heard.text);
    if(match<.95) throw Error(id+" pickup mismatch: "+heard.text);
    const x=pcm(48000,"loudnorm=I=-15:TP=-2:LRA=7");
    const take=trimToSpeech(x,48000,whisperWords(text,heard.chunks,x,48000),{quiet:.01});
    const {duration,words}=take;
    timing.clips[id]={duration,words,voice:"kokoro"};
    const meta={duration,words,match,pitch:medianPitch(sample),yin:2,engine:"kokoro",voice:"santa"};
    ready.push({out,meta,wav:encodeWav(take.x,48000)});
    console.log(id,heard.text,match);
  }
  for(const {out,meta,wav} of ready){
    fs.writeFileSync(out,wav);
    fs.writeFileSync(out+".json",JSON.stringify(meta));
  }
  fs.writeFileSync(root+"timings.json",JSON.stringify(timing,null,1));
}
