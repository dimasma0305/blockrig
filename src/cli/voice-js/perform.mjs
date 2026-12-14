// The project supplies the same three offline models used by make_voice.mjs.
// Keep all trials in memory. A rejected take cannot overwrite the current WAV.
import fs from "node:fs";
import {finish} from "./finish.mjs";
import {planPerformance,scorePerformance,splitDialogue,whisperWords,addPauses,
  maxTakeSeconds,matchScore,encodeWav} from "blockrig/voice";

export async function perform(group, refPitch, ctx) {
  const {cfg,base,cb,fish,asr,readPcm,ff,tmp,voiceOf,takeKey,pauses,kokoro}=ctx;
  const count=cfg.expressive, sr=48000;
  if(!Number.isInteger(count)||count<5||count>10) throw Error("Expected 5–10 expressive takes");
  const text=group.map(l=>l.text).join(" "), counts=group.map(l=>l.text.trim().split(/\s+/).length);
  const who=voiceOf(group[0]), report=[];
  const pool=[];
  // Every variation uses the same conditioning voice. Keep the base text and
  // first seed in the audition to allow comparison with the ordinary pass.
  async function audition(i,backup=false){
    const high=report.filter(t=>t.lines?.some(l=>l.pitch>refPitch && l.off>l.limit)).length;
    const plans=group.map(l=>planPerformance(l,i,base,high)), p=plans[0];
    const job=fish?.take(group,i);
    const script=job?.text??plans.map(v=>v.text).join(" ");
    const seed=job?.seed??(1000+i*7919+text.length);
    const engine=job?"fish-speech":backup?"kokoro":"chatterbox-js";
    if(job && !fs.existsSync(job.file)){
      report.push({take:i,engine,seed,ok:false,heard:"",error:"no audio"});
      return;
    }
    if(backup){
      const voice=who==="narrator"?cfg.voice:cfg.voices[who].voice;
      const raw=await kokoro.generate(text,{voice,speed:1});
      fs.writeFileSync(tmp+"/raw.wav",Buffer.from(raw.toWav()));
    }else if(!job){
      const raw=await cb.speak(script,{exaggeration:p.ex,cfg:p.cfg,seed,
        maxTokens:Math.round(maxTakeSeconds(text)*25)});
      fs.writeFileSync(tmp+"/raw.wav",encodeWav(raw,24000));
    }
    const filters=["atempo="+p.tempo,"silenceremove=start_periods=1:start_threshold=-45dB",
      "loudnorm=I="+(-16+p.gain)+":TP=-1.5:LRA=7"];
    ff(job?.file??tmp+"/raw.wav",tmp+"/take.wav",filters.join(","));
    const pcm=readPcm(tmp+"/take.wav",16000), x=readPcm(tmp+"/take.wav",sr);
    const heard=await asr(pcm,{return_timestamps:"word"});
    const entry={take:i,engine,seed,heard:heard.text.trim(),
      settings:job?{script,tempo:p.tempo}:backup?undefined:{script,exaggeration:p.ex,cfg:p.cfg,tempo:p.tempo},
      match:matchScore(text,heard.text),ok:false};
    report.push(entry);
    if(group.length>1 && (entry.match<1 || heard.chunks?.length!==counts.reduce((a,b)=>a+b,0)))return;
    const words=whisperWords(text,heard.chunks??[],x,sr);
    const parts=group.length===1?[{x,words}]:splitDialogue(x,sr,words,counts);
    if(!parts)return;
    entry.lines=parts.map((part,j)=>{
      const from=parts.slice(0,j).reduce((sum,s)=>sum+s.x.length,0);
      const segment=pcm.subarray(Math.round(from/3),Math.round((from+part.x.length)/3));
      return scorePerformance(segment,16000,{line:group[j],refPitch,words:part.words,
        heard:group.length===1?heard.text:group[j].text});
    });
    entry.ok=entry.lines.every(l=>l.ok);
    entry.score=entry.lines.reduce((s,l)=>s+l.score,0)/parts.length;
    if(entry.ok)pool.push({parts,entry});
  }
  const ids=group.map(l=>l.id).join("+");
  for(let i=0;i<count;i++){
    await audition(i);
    const last=report.at(-1);
    console.log(ids,"take",i+1,last.ok?"clear":"rejected",last.heard);
  }
  async function choose(){
    // Check the final reading in isolation, including each half of a split.
    // The selected seed can change when a pause or emphasis blurs a word.
    for(const trial of pool.sort((a,b)=>b.entry.score-a.entry.score)){
      trial.entry.final=[];
      for(const [i,line] of group.entries()){
        const {x,words}=trial.parts[i], dry=addPauses(x,sr,words,pauses);
        const file=tmp+"/check.wav";
        fs.writeFileSync(file,encodeWav(dry.x,sr));
        try {
          fs.writeFileSync(file,finish(file,{voice:who,words:dry.words},line,cfg));
        } catch(error) {
          if(!(error instanceof RangeError && error.message.startsWith("Word ")))throw error;
          trial.entry.final.push({error:error.message});
          trial.entry.ok=false;
          break;
        }
        const result=await asr(readPcm(file,16000),{return_timestamps:"word"});
        const match=matchScore(line.text,result.text);
        trial.entry.final.push({heard:result.text.trim(),match});
        if(match<.95){trial.entry.ok=false;break;}
      }
      if(trial.entry.ok)return trial;
    }
  }
  let best=await choose();
  if(!best && group.length>1){
    console.log(ids,"no clean split, auditioning separately");
    for(const l of group)await perform([l],refPitch,ctx);
    return;
  }
  if(!best && !fish && (who==="narrator"?cfg.pitch:cfg.voices[who].pitch)===1){
    pool.length=0;
    await audition(count,true);
    best=await choose();
  }
  if(!best){
    fs.writeFileSync(group[0].out+".rejected.json",JSON.stringify(report,null,2));
    throw Error(ids+": no clear in-range reading. See "+group[0].out+".rejected.json");
  }
  for(const [i,line] of group.entries()){
    const {x,words}=best.parts[i];
    const cooked=addPauses(x,sr,words,pauses);
    const {pitch,match}=best.entry.lines[i];
    const meta={engine:best.entry.engine,duration:cooked.x.length/sr,voice:who,
      emotion:planPerformance(line).mood,match,pitch,yin:2,key:takeKey(line),words:cooked.words,
      audition:{group:ids,selected:best.entry.take,trials:report}};
    fs.writeFileSync(line.out,encodeWav(cooked.x,sr));
    fs.writeFileSync(line.out+".json",JSON.stringify(meta));
  }
  console.log(ids,"selected",best.entry.engine,best.entry.take+1);
}
