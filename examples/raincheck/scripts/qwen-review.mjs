// Score dry auditions on the original transcript and prepare level-matched previews.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {decode} from "../../../src/cli/voice-js/finish.mjs";
import {pipeline,env} from "@huggingface/transformers";
import {encodeWav,trimToSpeech,whisperWords,scorePerformance,medianPitch} from "blockrig/voice";
env.cacheDir=path.join(os.homedir(),".cache","transformers-js");
const read=file=>JSON.parse(fs.readFileSync(file,"utf8"));
const story=read("src/generated/story.json");
const cues=read("docs/audition.json");
const lines=story.shots.filter(s=>s.narration);
const asr=await pipeline("automatic-speech-recognition","onnx-community/whisper-small.en_timestamped",{dtype:"fp32"});
for(const preset of process.argv.slice(2)){
  if(!/^[a-z_]+-\d+$/.test(preset))throw Error("Expected a Qwen audition folder such as vivian-42");
  const dir="out/qwen/"+preset;
  const recordings=lines.map(({id})=>decode(dir+"/"+id+".wav",16000));
  // Different actors have different registers. Judge consistency within a single preset.
  const pitches=recordings.map(x=>medianPitch(x)).sort((a,b)=>a-b);
  const refPitch=(pitches[1]+pitches[2])/2;
  const samples=[],report=[];
  for(const [i,shot] of lines.entries()){
    // Fish's inline tone tags are unrelated to Qwen's free-form direction.
    const {id,narration}=shot, line={...shot,inflection:cues[id]?.inflection??shot.inflection};
    const file=dir+"/"+id+".wav";
    const card=read(dir+"/"+id+".json");
    if(narration!==card.recipe.settings.text)throw Error("Stale Qwen text for "+id);
    const pcm=recordings[i],heard=await asr(pcm,{return_timestamps:"word"});
    const words=whisperWords(narration,heard.chunks,pcm,16000);
    const stats=scorePerformance(pcm,16000,{line,words,heard:heard.text,refPitch});
    const {x}=trimToSpeech(decode(file,48000),48000,[],{quiet:.01,tail:.13});
    const rms=Math.sqrt(x.reduce((n,v)=>n+v*v,0)/x.length);
    if(!(rms>.001))throw Error("Silent Qwen take "+file);
    const gain=Math.min(.11/rms,.91/x.reduce((p,v)=>Math.max(p,Math.abs(v)),0));
    const clip=x.map(v=>v*gain);
    fs.writeFileSync(dir+"/"+id+"-matched.wav",encodeWav(clip,48000));
    samples.push(clip,new Float32Array(19200));
    const row={id,engine:"Qwen",preset,heard:heard.text.trim(),refPitch,words,...stats};
    report.push(row);
    console.log(preset,id,JSON.stringify(row.heard),stats.match.toFixed(2),stats.pitch.toFixed(0),stats.terminal?.toFixed(1),stats.ok);
  }
  let offset=0;
  const reel=new Float32Array(samples.reduce((n,c)=>n+c.length,0));
  for(const clip of samples){reel.set(clip,offset);offset+=clip.length}
  fs.writeFileSync(dir+"/audition.wav",encodeWav(reel,48000));
  fs.writeFileSync(dir+"/report.json",JSON.stringify(report,null,2));
}
