// Preview the final spoken clip before committing a selection. Match the
// 48 kHz PCM conversions in voice.mjs and word envelopes in direct.mjs.
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {trimToSpeech,encodeWav,directSpeech,cueBreath,planPerformance} from "blockrig/voice";

const sr=48000;
export function decode(file,rate=sr,filter="anull"){
  const b=execFileSync("ffmpeg",["-nostdin","-v","error","-i",file,"-af",filter,"-ar",String(rate),"-ac","1","-f","f32le","pipe:1"],{maxBuffer:64*1024**2});
  return new Float32Array(b.buffer,b.byteOffset,b.length/4);
}
export function finish(file,meta,line,cfg){
  const shift=meta.voice==="narrator" ? cfg.shift : null;
  const speed=shift?.tempo??1,pitch=shift?.pitch??1;
  const filter=shift ? ["asetrate=48000*"+pitch,"aresample=48000:resampler=soxr",
    ...(Math.abs(speed/pitch-1)>.001?["atempo="+(speed/pitch).toFixed(4)]:[])].join(",") : "anull";
  const words=meta.words.map(w=>({...w,start:+(w.start/speed).toFixed(3),end:+(w.end/speed).toFixed(3)}));
  const take=trimToSpeech(decode(file,sr,filter),sr,words,{quiet:.01});
  const plan=planPerformance(line), path="assets/audio/breaths/"+plan.breath+".wav";
  const breath=["gasp","sigh"].includes(plan.breath)&&fs.existsSync(path)?decode(path).subarray(0,sr):undefined;
  const shaped=cueBreath(take.x,sr,take.words,plan.breath,breath);
  const dry=encodeWav(shaped.x,sr);
  const pcm=Float32Array.from(new Int16Array(dry.buffer,dry.byteOffset+44,shaped.x.length),x=>x/32768);
  const final=directSpeech(pcm,sr,shaped.words,{emphasis:line.levels??plan.emphasis});
  return encodeWav(final.x,sr);
}
