// Preview the final spoken clip before committing a selection. Match the
// 48 kHz PCM conversions in voice.mjs and word envelopes in direct.mjs.
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {trimToSpeech,encodeWav,directSpeech,cueBreath,planPerformance,medianPitch,planVoiceShift,reviewVoiceShift} from "blockrig/voice";

const sr=48000;
export function decode(file,rate=sr,filter="anull"){
  const b=execFileSync("ffmpeg",["-nostdin","-v","error","-i",file,"-af",filter,"-ar",String(rate),"-ac","1","-f","f32le","pipe:1"],{maxBuffer:64*1024**2});
  return new Float32Array(b.buffer,b.byteOffset,b.length/4);
}
// One rate decision for auditions and production, always from the dry take.
// targetHz keeps the original inflection and couples pitch to playback speed.
export function shiftSettings(file,shift){
  const adaptive=shift?.targetHz!=null;
  const plan=adaptive ? planVoiceShift(medianPitch(decode(file,16000),16000,{maxHz:520}),shift) : shift;
  const {pitch=1,tempo=1}=plan??{};
  const filter=shift ? ["aresample=48000","asetrate=48000*"+pitch,"aresample=48000:resampler=soxr",
    ...(Math.abs(tempo/pitch-1)>.001?["atempo="+(tempo/pitch).toFixed(4)]:[])].join(",") : "anull";
  return {pitch,tempo,limited:plan?.limited??false,filter};
}
export function scaleWords(words,tempo){
  return words.map(w=>({...w,start:+(w.start/tempo).toFixed(3),end:+(w.end/tempo).toFixed(3)}));
}
export function finish(file,meta,line,cfg,report){
  const shift=meta.voice==="narrator" ? cfg.shift : null;
  const settings=shiftSettings(file,shift);
  const words=scaleWords(meta.words,settings.tempo);
  const take=trimToSpeech(decode(file,sr,settings.filter),sr,words,{quiet:.01});
  const plan=planPerformance(line), path="assets/audio/breaths/"+plan.breath+".wav";
  const breath=["gasp","sigh"].includes(plan.breath)&&fs.existsSync(path)?decode(path).subarray(0,sr):undefined;
  const shaped=cueBreath(take.x,sr,take.words,plan.breath,breath);
  const dry=encodeWav(shaped.x,sr);
  const pcm=Float32Array.from(new Int16Array(dry.buffer,dry.byteOffset+44,shaped.x.length),x=>x/32768);
  const final=directSpeech(pcm,sr,shaped.words,{emphasis:line.levels??plan.emphasis});
  if(report && shift?.targetHz!=null){
    const source=trimToSpeech(decode(file),sr,[],{quiet:.01}).x;
    report.shift={...settings,...reviewVoiceShift(source,final.x,sr,settings)};
  }
  return encodeWav(final.x,sr);
}
