// Alternative Chatterbox readings for the locked Christmas cut. Keep them
// separate from the normal take cache so retakes never shift a voice twice.
import fs from "node:fs";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {encodeWav,matchScore,trimToSpeech} from "blockrig/voice";

const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const root="assets/audio/";
const cfg=read("src/generated/story.json").voice.chatterbox;
const timing=read(root+"timings.json");
const readings={
  me:["ME!!"],
  punch:["Fine SHIT!!",1.29,.92],
  alone:["Oh... it was all just a dream.",1.04,2.27],
};
const lines=read(root+"lines.json").filter(l=>l.speaker==="kai"&&Object.hasOwn(readings,l.id)
  &&matchScore(l.text,readings[l.id][0])===1);
if(!lines.length)process.exit(0);
const folder="out/kai-takes/";
fs.mkdirSync(folder,{recursive:true});
const input=folder+"lines.json";
fs.writeFileSync(input,JSON.stringify(lines.map(l=>({...l,text:readings[l.id][0],out:folder+l.id+".wav"}))));
const model=fileURLToPath(new URL("./cli/voice-js/make_voice.mjs",import.meta.resolve("blockrig")));
const settings={...cfg,takes:2,excited:{exaggeration:1.19,cfg:.42},sad:{exaggeration:.53,cfg:.52,tempo:.89},stopPause:.31};
execFileSync(process.execPath,[model,"--lines",input,"--config",JSON.stringify(settings)],{stdio:"inherit"});

const ready=[];
for(const {id,text,out} of lines){
  // "Me!" anchors the excited pitch comparison, but the original reads more clearly.
  if(id==="me")continue;
  const file=folder+id+".wav",meta=read(file+".json");
  if(meta.match<.99)throw Error("Unclear Kai take for "+id);
  const [,tempo,limit]=readings[id];
  const pitch=cfg.shift?.pitch??1;
  const filter="asetrate=48000*"+pitch+",aresample=48000:resampler=soxr,atempo="+(tempo/pitch).toFixed(5);
  const buf=execFileSync("ffmpeg",["-v","error","-i",file,"-af",filter,"-ac","1","-f","f32le","pipe:1"]);
  const pcm=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4);
  const tokens=text.split(/\s+/);
  const stamps=meta.words.map(({start,end},i)=>({word:tokens[i],start:start/tempo,end:end/tempo}));
  const {x,duration,words}=trimToSpeech(pcm,48000,stamps,{quiet:.01});
  if(duration>limit)throw Error(id+" runs past the picture edit at "+duration+" s");
  timing.clips[id]={duration,words,voice:meta.engine};
  const {key,...info}=meta;
  ready.push({out,x,info:{...info,duration,words,shift:"resample "+pitch+" tempo "+tempo}});
  console.log(id,duration,meta.pitch);
}
for(const {out,x,info} of ready){
  fs.writeFileSync(out,encodeWav(x,48000));
  fs.writeFileSync(out+".json",JSON.stringify(info));
}
fs.writeFileSync(root+"timings.json",JSON.stringify(timing,null,1));
