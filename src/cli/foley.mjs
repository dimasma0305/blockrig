// BlockRig extra. Build one stereo effects stem for Studio and the offline
// render. Both commands use the same shot direction and cache.
import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {createHash} from "node:crypto";
import {createTimeline,directStory} from "blockrig/video";
import {backgroundGain,spatialGain} from "blockrig/voice";
import {SR,reverb} from "./music-synth.mjs";
import {writeWav} from "./music.mjs";
import {SFX,parseSfx,sfxCues,ambienceSections,sfxVersion,ensureSfx} from "./sfx.mjs";
import {loadSounds} from "./sound-bank.mjs";
import {cueSources,sampleCue} from "./foley-sounds.mjs";

const sample=t=>Math.round(SR*t);
// https://create.roblox.com/docs/reference/engine/classes/AudioReverb
// Freeverb sends for short rooms and open locations. These are artistic
// choices in the offline mixer, independent of Roblox reverb parameters.
const spaces={
  room:{size:.51,damp:.59,predelay:.007},
  street:{size:.66,damp:.49,predelay:.034},
  plaza:{size:.79,damp:.36,predelay:.054},
};

function direction(value,fallback){
  const pair=Array.isArray(value)?value:[value??fallback,value??fallback];
  if(pair.length!==2 || !pair.every(Number.isFinite)) throw new Error("Expected a scalar or two endpoints");
  return pair;
}

export function buildFoley(T,{events=[],quiet=[]}={},library=new Map()){
  const n=sample(T.TOTAL), pair=()=>[new Float32Array(n),new Float32Array(n)];
  const [l,r]=pair(), sends=new Map(), report=[];
  const shots=T.SHOTS.map(s=>({id:s.id,start:s.startFrame,end:s.endFrame}));
  function sound(name){
    if(!library.has(name)) throw Error("Missing recording for "+name);
    return library.get(name);
  }
  // Keep legacy cues at the same level, including explicit seconds vs fractions.
  for(const cue of sfxCues(T.story,shots,T.FPS)){
    const [a,b]=sound(cue.name),start=sample(cue.at),level=SFX[cue.name].volume*cue.gain;
    report.push({kind:"story",sound:cue.name,sources:[cue.name],sample:start,frame:Math.round(start*T.FPS/SR),gain:level});
    for(let j=0;j<a.length && j+start<n;j++){
      l[start+j]+=level*a[j]; r[start+j]+=level*b[j];
    }
  }
  for(const bed of ambienceSections(T.story,shots,T.FPS,T.TOTAL)){
    const [a,b]=sound(bed.name),start=sample(bed.from),length=sample(bed.to)-start;
    const level=bed.volume??SFX[bed.name].volume;
    report.push({kind:"ambience",sound:bed.name,sources:[bed.name],sample:start,frame:Math.round(start*T.FPS/SR),gain:level,duration:bed.to-bed.from});
    for(let j=0;j<length;j++){
      const gain=level*Math.min(1,j/sample(.18),(length-1-j)/sample(.42));
      l[start+j]+=a[j%a.length]*gain; r[start+j]+=b[j%b.length]*gain;
    }
  }
  for(const [index,cue] of events.entries()){
    const {shot,at=0,space,gain=1,send=.24,fade=0,seed=index+1}=cue;
    const s=T.byId(shot);
    if(!s || ![at,gain,send,fade].every(Number.isFinite) || at<0 || at>=s.dur || gain<0 || send<0 || fade<0 ||
      !Number.isSafeInteger(seed) || (space!=null && !Object.hasOwn(spaces,space)) ||
      (cue.duration!=null && cue.duration>T.TOTAL-s.start-at+.00001))
      throw new RangeError("Invalid Foley cue "+index+" in "+shot);
    const [pan,endPan]=direction(cue.pan,0),[dist,endDist]=direction(cue.distance,0);
    spatialGain(pan,dist); spatialGain(endPan,endDist);
    const start=sample(s.start+at), x=sampleCue(library,{...cue,seed});
    const length=Math.min(x.length,n-start), edge=sample(fade);
    if(space && !sends.has(space)) sends.set(space,pair());
    const sendBus=sends.get(space);
    // Interpolate gains in short blocks. Accumulate by sample, independent
    // of how the video was split between render tabs.
    const block=pan===endPan && dist===endDist ? length : 96;
    let [a,b]=spatialGain(pan,dist);
    for(let pos=0;pos<length;pos+=block){
      const size=Math.min(length-pos,block), u=(pos+size)/length;
      const [c,d]=spatialGain(pan+(endPan-pan)*u,dist+(endDist-dist)*u);
      for(let j=0;j<size;j++){
        const k=pos+j, m=start+k;
        const v=x[k]*gain*(edge?Math.min(1,k/edge,(length-1-k)/edge):1);
        const left=v*(a+(c-a)*j/size), right=v*(b+(d-b)*j/size);
        l[m]+=left; r[m]+=right;
        if(sendBus){sendBus[0][m]+=left*send; sendBus[1][m]+=right*send;}
      }
      a=c;b=d;
    }
    report.push({...cue,seed,sources:cueSources({...cue,seed}),sample:start,frame:Math.round(start*T.FPS/SR)});
  }
  for(const [space,[a,b]] of sends){
    const [left,right]=reverb(a,b,spaces[space]);
    for(let j=0;j<n;j++){l[j]+=left[j];r[j]+=right[j];}
  }
  backgroundGain([],0,quiet); // validate fades even if narration is absent
  if(quiet.some(q=>q.to>T.TOTAL)) throw new RangeError("Quiet interval beyond the end");
  let peak=0;
  for(let i=0;i<n;i++){
    const release=Math.min(1,(n-1-i)/sample(.025));
    l[i]*=release; r[i]*=release;
    peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
  }
  if(!Number.isFinite(peak)) throw new RangeError("Invalid effects mix");
  const trim=peak>.98 ? .98/peak : 1;
  if(trim<1) for(let i=0;i<n;i++){l[i]*=trim;r[i]*=trim;}
  return {channels:[l,r],report,peak:peak*trim,trim,quiet};
}

export async function prepareFoley(inputTimings){
  const read=f=>JSON.parse(fs.readFileSync(f,"utf8"));
  const file="assets/audio/timings.json",timings=inputTimings??read(file);
  const {foley:previous,...input}=timings;
  const story=read("src/generated/story.json"), T=createTimeline(story,input);
  const script="scripts/foley.mjs";
  const authored=fs.existsSync(script) ? await (await import(pathToFileURL(script).href)).default(T,input,()=>directStory(T,process.env.BLOCKRIG_CINEMA_PLAN ? read(process.env.BLOCKRIG_CINEMA_PLAN) : {})) : null;
  const names=[...story.shots.flatMap(s=>parseSfx(s.sfx).map(c=>c.name)),
    ...(story.ambience??[]).map(a=>a.name).filter(n=>n!=="none")];
  const plan=authored??(names.length?{}:null);
  const save=()=>fs.writeFileSync(file,JSON.stringify(timings,null,1));
  if(plan==null){
    if(timings.foley){delete timings.foley;save();}
    return;
  }
  if(typeof plan!=="object" || Array.isArray(plan)) throw new TypeError("Expected {events, quiet} or null");
  for(const [index,cue] of (plan.events??[]).entries()) names.push(...cueSources({seed:index+1,...cue}));
  const {files,version}=await ensureSfx(names);
  const hash=createHash("sha256").update(sfxVersion()).update(version);
  for(const f of ["foley.mjs","foley-sounds.mjs","music-synth.mjs","../voice/mix.js"])
    hash.update(fs.readFileSync(new URL(f,import.meta.url)));
  const key=hash.update(JSON.stringify([plan,T.FPS,T.SHOTS.map(s=>[s.id,s.startFrame,s.endFrame,s.sfx]),story.ambience])).digest("hex");
  const audio="audio/foley.wav", dest="assets/"+audio;
  const checksum=()=>createHash("sha256").update(fs.readFileSync(dest)).digest("hex");
  if(previous?.key===key && previous.file===audio && fs.existsSync(dest) && fs.existsSync("out/foley.json") && previous.sha256===checksum()){
    console.log("Foley unchanged");return;
  }
  const {channels,report,peak,trim,quiet}=buildFoley(T,plan,loadSounds(files));
  writeWav(dest,channels);
  fs.mkdirSync("out",{recursive:true});
  fs.writeFileSync("out/foley.json",JSON.stringify({key,rate:SR,peak,trim,quiet,files,events:report},null,2));
  timings.foley={key,file:audio,quiet,sha256:checksum()};
  save();
  console.log("Foley: "+report.length+" cues, peak "+peak.toFixed(3)+", trim "+trim.toFixed(3)+", see out/foley.json");
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await prepareFoley();
