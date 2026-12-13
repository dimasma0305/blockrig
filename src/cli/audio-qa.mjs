// https://create.roblox.com/docs/reference/engine/classes/AudioAnalyzer
// Offline BlockRig extra. Measure the actual export and compare its beat
// windows with the music used in the edit. No playback or gain changes.
import {spawnSync,execFileSync} from "node:child_process";
import path from "node:path";

// BlockRig extra. Keep dynamics intact on a reel with no narration.
// Preserve headroom for AAC and leave loud or unmeasurable stems alone.
export function reelGain({input_i,input_tp}){
  const integrated=Number(input_i),peak=Number(input_tp);
  if(!Number.isFinite(integrated)||!Number.isFinite(peak)) return 0;
  return Math.max(0,Math.min(-17-integrated,-2-peak,14));
}

const rate=8000;
const round=v=>Math.round(v*10)/10;

// Normalized correlation tolerates a different mix level. Search every sample
// since a one-sample lag can move a sharp attack at this analysis rate.
// Reject quiet, obscured or repetitive windows instead of reporting zero lag.
export function measureSync(source,render,time,fps){
  const at=Math.round(time*rate);
  const a=Math.max(0,at-800), b=Math.min(source.length,at+1200);
  const uncertain={state:"uncertain",offsetMs:null};
  if(b-a<400) return uncertain;
  let power=0;
  for(let i=a;i<b;i++) power+=source[i]**2;
  if(power<1e-8*(b-a)) return uncertain;
  const radius=960, values=new Float64Array(2*radius+1);
  let best=0,lag=0;
  for(let d=Math.max(-radius,-a);d<=Math.min(radius,render.length-b);d++){
    let sum=0,energy=0;
    for(let i=a;i<b;i++){
      const v=render[i+d];
      sum+=source[i]*v;
      energy+=v*v;
    }
    if(energy<1e-8*(b-a)) continue;
    const score=sum/Math.sqrt(power*energy);
    values[d+radius]=score;
    if(score>best){best=score;lag=d;}
  }
  if(best<.42 || values.some((v,i)=>Math.abs(i-radius-lag)>rate/fps && v>best-.05)) return uncertain;
  return {state:Math.abs(lag)*fps>rate?"drift":"ok",offsetMs:round(1000*lag/rate),confidence:Math.round(best*1000)/1000};
}

// The read-only meter uses the input fields of ffmpeg loudnorm. Thresholds
// are editorial review levels for shorts, not a platform delivery standard.
export function mixLevels(data){
  const meter=v=>{
    if(v==="-inf") return null;
    if(v==null || !Number.isFinite(+v)) throw new Error("Invalid audio meter output");
    return +v;
  };
  const lufs=meter(data.input_i),peakDbTP=meter(data.input_tp),rangeLU=meter(data.input_lra);
  const warnings=[];
  if(lufs==null) warnings.push(peakDbTP==null?"silent":"below-gate");
  else if(lufs< -21) warnings.push("quiet");
  else if(lufs> -12) warnings.push("loud");
  if(peakDbTP!=null && peakDbTP>=0) warnings.push("overload");
  else if(peakDbTP!=null && peakDbTP> -1) warnings.push("headroom");
  const peakDbFS=meter(data.sample);
  if(peakDbFS!=null && peakDbFS>=0) warnings.push("clipping-risk");
  return {lufs,peakDbTP,peakDbFS,rangeLU,warnings};
}

function decode(file,start,length,loop=false){
  const pcm=execFileSync("ffmpeg",["-nostdin","-v","error","-xerror",...(loop?["-stream_loop","-1"]:[]),
    "-i",file,"-map","0:a:0","-vn","-ss",String(start),"-t",String(length),
    "-af","aresample=8000:async=1:first_pts=0","-ac","1","-ar",String(rate),"-f","f32le","pipe:1"],
    {maxBuffer:Math.ceil((length+1)*rate*4),timeout:120000});
  return new Float32Array(pcm.buffer,pcm.byteOffset,pcm.byteLength/4);
}

export function qaAudio(file,T,{beats={}}={}){
  const windows=[];
  for(const [id,marks] of Object.entries(beats)){
    const shot=T.SHOTS.find(s=>s.id===id);
    if(!shot) throw new Error("Unknown shot for music sync: "+id);
    if(!Array.isArray(marks) || marks.some(t=>!Number.isFinite(t)||t<0||t>=shot.dur))
      throw new Error(id+": expected shot-local beat times");
    for(const time of marks){
      const absolute=shot.start+time;
      const cue=T.MUSIC.find(m=>m.file && m.from<=absolute && absolute<m.to);
      if(!cue) throw new Error(id+": no music at "+time);
      windows.push({id,time,absolute,cue});
    }
  }
  const meter=spawnSync("ffmpeg",["-nostdin","-hide_banner","-nostats","-xerror","-i",file,
    "-map","0:a:0","-vn","-af","astats=measure_perchannel=none:measure_overall=Peak_level,loudnorm=print_format=json","-f","null","-"],{encoding:"utf8",timeout:120000});
  if(meter.error) throw meter.error;
  const match=meter.stderr.match(/\{\s*"input_i"[^}]+\}/);
  if(meter.status!==0 || !match) throw new Error("Audio analysis failed for "+file+"\n"+meter.stderr.slice(-350));
  const sample=meter.stderr.match(/Peak level dB: ([-.0-9]+|-inf)/);
  if(!sample) throw new Error("Missing audio peak level");
  const levels=mixLevels({...JSON.parse(match[0]),sample:sample[1]});
  const sync=[],cache=new Map();
  for(const {id,time,absolute,cue} of windows){
    if(!cache.has(cue)){
      const duration=cue.to-cue.from;
      cache.set(cue,[decode(path.join("assets",cue.file),0,duration,cue.loop),decode(file,cue.from,duration)]);
    }
    const [source,render]=cache.get(cue);
    sync.push({id,time,...measureSync(source,render,absolute-cue.from,T.FPS)});
  }
  return {...levels,sync};
}
