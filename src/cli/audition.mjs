// Audition inside a video without modifying its story, timings, cast or master.
// Comparison files are local, ready-to-play recordings of the same dialogue.
import {decode,finish} from "./voice-js/finish.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {execFileSync} from "node:child_process";
import {fromProject,CLI_DIR} from "./project.mjs";
import {voiceSettings,voiceConfig} from "./voice-js/settings.mjs";
import {planPerformance,scorePerformance,encodeWav,whisperWords} from "blockrig/voice";

const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
const story=read("src/generated/story.json");
const {engine,fish:useFish,expressive}=voiceSettings(story.voice);
const cfg=voiceConfig(story.voice,engine),root="out/voice-audition/";
const useQwen=engine==="qwen3-tts";
const active=useQwen||useFish?engine:"chatterbox";
const dry=useQwen?root+"qwen-dry/":useFish?root+"fish-dry/":root;
const value=k=>process.argv.includes(k)?process.argv[process.argv.indexOf(k)+1]:undefined;
const takes=Number(value("--takes")??(expressive||5));
if(!Number.isInteger(takes)||takes<(useQwen?1:5)||takes>10)throw Error("Choose 1–10 Qwen or 5–10 other takes");
const ids=value("--shots")?.split(",");
const options=fs.existsSync("docs/audition.json")?read("docs/audition.json"):{};
const lines=story.shots.flatMap((s,idx)=>{
  if(!s.narration || ids&&!ids.includes(s.id))return [];
  if(!/^[\w-]+$/.test(s.id))throw Error("Invalid audition shot "+s.id);
  const {instruct,delivery,emphasis,intensity,breath,tones,inflection}=Object.assign({},s,options[s.id]);
  const line={id:s.id,text:s.say||s.narration,emotion:s.emotion,speaker:s.speaker,
    idx,location:s.location,continuity:s.continuity,locked:String(s.locked)==="true",connect:s.connect,captions:s.captions,
    instruct,delivery,emphasis,intensity,breath,tones,inflection,out:dry+s.id+".wav"};
  planPerformance(line);
  return [line];
});
if(!lines.length || ids?.some(id=>!lines.some(l=>l.id===id)))throw Error("Choose spoken shot IDs");
fs.mkdirSync(dry,{recursive:true});
const input=dry+"lines.json";
fs.writeFileSync(input,JSON.stringify(lines));
const envVars={...process.env};
delete envVars.VOICE_ONLY;
if(!process.argv.includes("--compare-only")){
  execFileSync(process.execPath,[path.join(CLI_DIR,"voice-js/make_voice.mjs"),"--lines",input,
    "--engine",useFish||useQwen?engine:"chatterbox-js","--config",JSON.stringify({...cfg,expressive:takes})],{stdio:"inherit",env:envVars});
}

const sr=48000;
const timing=fs.existsSync("assets/audio/timings.json")?read("assets/audio/timings.json"):{};
const sources=["original","qwen3-tts","chatterbox","fish-speech","indextts2"];
const result=[],samples=[];
const {env,pipeline}=await fromProject("@huggingface/transformers");
env.cacheDir=path.join(os.homedir(),".cache","transformers-js");
const asr=await pipeline("automatic-speech-recognition","onnx-community/whisper-small.en_timestamped",{dtype:"fp32"});
for(const l of lines){
  const plan=planPerformance(l), raw=l.out;
  const row={id:l.id,text:l.text,delivery:plan.delivery,recordings:{}};
  const file="assets/audio/"+(timing.clips?.[l.id]?.directed?"directed/":"")+l.id+".wav";
  for(const engine of sources){
    let target=root+engine+"/"+l.id+".wav";
    if(engine===active && fs.existsSync(raw)){
      // Keep externally supplied Fish recordings untouched.
      if(useQwen)target=root+"qwen-selected/"+l.id+".wav";
      if(useFish)target=root+"fish-selected/"+l.id+".wav";
      const meta=read(raw+".json");
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.writeFileSync(target,finish(raw,meta,l,cfg,row));
      row.audition=meta.audition;
      row.selectedEngine=meta.audition?.trials[meta.audition.selected]?.engine??meta.engine;
    }
    const source=engine==="original"?file:target;
    if(!fs.existsSync(source)){row.recordings[engine]=null;continue;}
    const pcm=decode(source,16000), heard=await asr(pcm,{return_timestamps:"word"});
    const words=whisperWords(l.text,heard.chunks??[],pcm,16000);
    const {match,pitch,span,ending,terminal,stress}=scorePerformance(pcm,16000,{line:l,words,heard:heard.text});
    const label=engine==="chatterbox" && row.selectedEngine==="kokoro"?"kokoro":engine;
    if(label!==engine)row.recordings[engine]=null;
    row.recordings[label]={heard:heard.text.trim(),match,pitch,span,ending,terminal,stress,duration:pcm.length/16000};
    console.log(l.id,label,match.toFixed(2),pitch.toFixed(0)+" Hz",span.toFixed(1)+" st",heard.text.trim());
    samples.push(decode(source),new Float32Array(sr*.32));
  }
  samples.push(new Float32Array(sr*.44));
  result.push(row);
}
if(!samples.some(x=>x.some(Boolean)))throw Error("No audible recordings for these shots");
const reel=new Float32Array(samples.reduce((n,x)=>n+x.length,0));
let at=0;
for(const x of samples){reel.set(x,at);at+=x.length;}
fs.writeFileSync(root+"comparison.wav",encodeWav(reel,sr));
fs.writeFileSync(root+"report.json",JSON.stringify(result,null,2));
console.log(root+"comparison.wav",root+"report.json");
