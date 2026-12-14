// The two-word pickup often loses its first consonant in Chatterbox.
// Read it with the very same Kokoro voice that supplied Santa's voice sample.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {encodeWav, matchScore, medianPitch, trimToSpeech, whisperWords} from "blockrig/voice";

const file="assets/audio/list.wav";
const raw="assets/audio/pickup.wav";
const json=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const text=json("assets/audio/lines.json").find(l=>l.id==="list").text;
const {voice,pitch}=json("src/generated/story.json").voice.chatterbox.voices.santa;
const meta=json(file+".json");
if (meta.match<.95 && text==="Who put...") {
  // Load each speech model in its own process. They use different ONNX runtimes.
  if(process.argv.includes("--speak")){
    const {KokoroTTS}=await import("kokoro-js");
    const model=await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX",{dtype:"fp32",device:"cpu"});
    const take=await model.generate(text,{voice,speed:1.04});
    // Apply the same preset pitch as the Chatterbox reference sample.
    execFileSync("ffmpeg",["-y","-v","error","-i","pipe:0","-af","rubberband=pitch="+pitch+":formant=shifted","-ar","48000",raw],
      {input:Buffer.from(take.toWav())});
  }else{
    execFileSync(process.execPath,[fileURLToPath(import.meta.url),"--speak"]);
    const {env,pipeline}=await import("@huggingface/transformers");
    env.cacheDir=path.join(os.homedir(),".cache","transformers-js");
    const asr=await pipeline("automatic-speech-recognition","onnx-community/whisper-small.en_timestamped",{dtype:"fp32"});
    const pcm=(sr,filter="anull")=>{
      const b=execFileSync("ffmpeg",["-nostdin","-v","error","-i",raw,"-af",filter,"-ar",String(sr),"-ac","1","-f","f32le","pipe:1"]);
      return new Float32Array(b.buffer,b.byteOffset,b.length/4);
    };
    const sample=pcm(16000), heard=await asr(sample,{return_timestamps:"word"});
    const match=matchScore(text,heard.text);
    if(match<.95)throw Error("Pickup mismatch: "+heard.text);
    const x=pcm(48000,"loudnorm=I=-15:TP=-2:LRA=7");
    const take=trimToSpeech(x,48000,whisperWords(text,heard.chunks,x,48000),{quiet:.01});
    const timing=json("assets/audio/timings.json");
    const {duration,words}=take;
    const clip={duration,words,voice:"kokoro"};
    timing.clips.list=clip;
    fs.writeFileSync(file,encodeWav(take.x,48000));
    fs.writeFileSync(file+".json",JSON.stringify({duration,words,match,pitch:medianPitch(sample),yin:2,engine:"kokoro",voice:"santa"}));
    fs.writeFileSync("assets/audio/timings.json",JSON.stringify(timing,null,1));
    console.log("Santa pickup",heard.text,match);
  }
}
