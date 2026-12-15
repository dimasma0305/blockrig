// BlockRig extras. Roblox AudioTextToSpeech exposes VoiceId, Speed and Pitch.
// This offline direction pass keeps the voice reference and pitch setting fixed.
// https://create.roblox.com/docs/reference/engine/classes/AudioTextToSpeech
import { pitchFrames, speechBounds } from "./audio.js";
import { moodOf, emotionSettings, judgeTake, LOUD_EMOTIONS, maxTakeSeconds } from "./takes.js";
import { breaths, gapAt } from "./delivery.js";

/** BlockRig extra. Local speech engine for a project without an explicit choice. */
export const DEFAULT_VOICE_ENGINE = "qwen3-tts";

// Fish S2 Pro inline controls. https://huggingface.co/fishaudio/s2-pro
const tags = {
  shocked:"shocked", excited:"excited", happy:"delight", angry:"angry", panic:"shocked",
  scared:"surprised", smug:"laughing tone", sad:"sad", whisper:"whisper",
};
const styles = {
  explosive: [10, 2.8, 1.04, -1], animated: [7, 2, 1, 0],
  teasing: [6, 1.6, .96, 1], restrained: [3, .9, 1, 1],
  tender: [4, 1, .93, 2], fading: [5, -1.7, .92, 3],
};
const plain = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}']/gu, "");
const clamp = (n,a,b) => Math.min(b,Math.max(a,n));

// Keep the transcript clean. Only the Fish renderer receives bracketed directions.
// Split after punctuation followed by whitespace so 3.14 stays a single word.
function phrases(text, tones) {
  const parts=text.split(/(?<=[.!?…。！？])\s+/u);
  const hints=typeof tones==="string" ? tones.split("|").map(s=>s.trim()) : [];
  if (parts.length!==hints.length || hints.some(s=>!/^\p{L}[\p{L} '-]{0,47}$/u.test(s)))
    throw Error("Expected tones separated by |, one short direction per sentence ("+parts.length+")");
  return parts.map((s,i)=>"["+hints[i]+"] "+s).join(" ");
}

/** BlockRig extra. A per-line target and a deterministic variation for each audition. */
export function planPerformance(line, take=0, base=emotionSettings(moodOf(line)),highTakes=0) {
  const mood=moodOf(line), loud=LOUD_EMOTIONS.includes(mood);
  const delivery=line.delivery ?? (loud ? "explosive" : mood==="sad" ? "fading"
    : mood==="whisper" ? "tender" : mood==="smug" ? "teasing"
    : ["serious","flat"].includes(mood) ? "restrained" : "animated");
  const intensity=line.intensity ?? (loud ? .82 : .6);
  const breath=line.breath ?? "none";
  if(!Object.hasOwn(styles,delivery)) throw Error("Unknown delivery "+delivery);
  if(!Number.isFinite(intensity) || intensity<0 || intensity>1) throw Error("Expected intensity from 0 to 1");
  if(!["none","gasp","sigh","hesitate"].includes(breath)) throw Error("Unknown breath "+breath);
  const [span,db,tempo,duck]=styles[delivery];
  const text=(line.say??line.text??line.narration??"").trim();
  if(line.tones!=null)phrases(text,line.tones);
  if(line.inflection!=null && !["rise","fall","level"].includes(line.inflection))
    throw Error("Expected inflection rise, fall or level");
  const words=text.split(/\s+/);
  const hot=line.emphasis ?? line.captions?.filter(c=>c.highlight).at(-1)?.highlight;
  const index=hot ? words.map(plain).lastIndexOf(plain(hot)) : -1;
  if(line.emphasis!=null && (index<0 || !plain(hot))) throw Error("Emphasis must name a spoken word");
  const stress=index<0 ? words.length-1 : index;
  const emphasis=Object.fromEntries([[words[stress],db*intensity]]);
  // If a reaction repeatedly overshoots the actor's pitch ceiling, give the
  // model a less exaggerated prompt. Never retune the voice or relax the limit.
  const ease=highTakes>=2 ? Math.min(.68,.32+.12*(highTakes-2)) : 0;
  const variant=[0,-.12,.1,-.22,.17][take%5];
  if(!ease && take%2 && db>0 && words[stress].length>1) words[stress]=words[stress].toUpperCase();
  if(take%3===2 && delivery==="explosive" && !/[!?]$/.test(text)) words[words.length-1]+="!";
  return {mood,delivery,intensity,stress,emphasis,breath,duck:duck*intensity,
    text:words.join(" "),span:span*(.55+.65*intensity),
    ex:clamp((base.ex*(.64+.56*intensity)+variant)*(1-ease),.25,1.45),
    cfg:clamp(base.cfg-variant*.18+ease*.22,.26,.78),
    tempo:base.tempo*(1+(tempo-1)*intensity+variant*.09),gain:base.gain};
}

/** BlockRig extra. Build a Fish prompt separately from the transcript used for
 * recognition and captions. Alternate restrained readings keep hot lines in range. */
export function fishPrompt(line, take=0) {
  const p=planPerformance(line,take);
  if(line.tones!=null && p.intensity!==0 && take%5!==4)return phrases(p.text,line.tones);
  const style={teasing:"laughing tone",tender:"low volume",fading:"sad",
    explosive:tags[p.mood]??"excited",animated:tags[p.mood]??"excited",restrained:""};
  let tag=line.delivery ? style[line.delivery] : tags[p.mood]??"";
  if(p.intensity===0 || take%5===4) tag="";
  else if(p.intensity<.35 || take%5===2) tag=tag==="shocked"?"surprised":"low volume";
  else if(p.intensity>.8 && take%5===3 && p.delivery==="explosive") tag="volume up";
  return (tag ? "["+tag+"] " : "")+p.text;
}

/** BlockRig extra. Plan one reproducible audition, keeping engine settings out of captions.
 * Supply reviewed Chatterbox options to reproduce an approved take. No model imports. */
export function planVoiceTake(input, options={}) {
  const {engine=DEFAULT_VOICE_ENGINE,take=0,base,highTakes=0}=options;
  if(!Number.isSafeInteger(take)||take<0)throw Error("Expected a non-negative take number");
  const lines=Array.isArray(input)?input:[input];
  const texts=lines.map(l=>(l.say??l.text??l.narration??"").trim());
  if(!lines.length||texts.some(s=>!s))throw Error("A voice take needs spoken text");
  const text=texts.join(" ");
  const plans=lines.map(l=>planPerformance(l,take,base,highTakes));
  const p=plans[0];
  if(engine==="kokoro")return {engine,text,script:text,options:{},plans};
  const qwen=engine==="qwen3-tts";
  if(!qwen&&engine!=="fish-speech"&&engine!=="chatterbox-js")throw Error("Unknown voice engine "+engine);
  const fish=engine==="fish-speech";
  const seed=options.seed??((fish||qwen?42:1000+text.length)+take*7919);
  const maxTokens=options.maxTokens??(qwen?Math.max(48,Math.ceil(maxTakeSeconds(text)*12)+12):fish?Math.max(160,Math.ceil(maxTakeSeconds(text)*25)):Math.round(maxTakeSeconds(text)*25));
  if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error("Invalid voice seed");
  if(!Number.isSafeInteger(maxTokens)||maxTokens<1)throw Error("Invalid maxTokens");
  if(qwen){
    // BlockRig extra. CustomVoice keeps acting direction separate from speech.
    // https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice
    const temperature=options.temperature??.85;
    if(!Number.isFinite(temperature)||temperature<=0)throw Error("Invalid temperature");
    const instruct=lines.map((line,i)=>{
      const plan=plans[i];
      const mood=plan.intensity===0?"Neutral":line.instruct?.trim() ||
        (plan.intensity>.75?"Strongly ":plan.intensity<.4?"Subtly ":"")+plan.mood+", "+plan.delivery;
      const tone=line.tones&&plan.intensity?" Sentence tones in order: "+line.tones.split("|").join(", then ")+".":"";
      const stress=line.emphasis?" Stress "+line.emphasis+".":"";
      const end=line.inflection?" Ending pitch: "+line.inflection+".":"";
      return mood.replace(/[.!?]?$/,".")+tone+stress+end;
    }).join(" Then ");
    return {engine,text,script:text,options:{seed,maxTokens,temperature,instruct},plans};
  }
  if(fish)return {engine,text,script:lines.map(l=>fishPrompt(l,take)).join(" "),options:{seed,maxTokens},plans};
  const settings={temperature:options.temperature??.8,cfg:options.cfg??p.cfg,seed,
    exaggeration:options.exaggeration??p.ex,maxTokens};
  for(const key of ["temperature","cfg","exaggeration"]){
    const v=settings[key];
    if(!Number.isFinite(v)||v<0||(key==="temperature"&&v===0))throw Error("Invalid "+key);
  }
  return {engine,text,script:plans.map(v=>v.text).join(" "),options:settings,plans};
}

// Estimate the last half-second of voiced speech separately from the whole-line arc.
// Median windows reject isolated octave errors. Ignore unvoiced endings and short clicks.
function terminalPitch(x,sr,words) {
  const last=words.at(-1);
  const end=last?.end??speechBounds(x,sr,{tail:0}).to;
  const from=Math.max(0,end-.52, (last?.start??0)-.12);
  const hz=pitchFrames(x.subarray(Math.round(from*sr),Math.round((end+.04)*sr)),sr);
  if(hz.length<6)return null;
  const size=Math.max(3,Math.floor(hz.length/3));
  const median=a=>a.sort((a,b)=>a-b)[Math.floor(a.length/2)];
  return 12*Math.log2(median(hz.slice(-size))/median(hz.slice(0,size)));
}

function energy(x,sr,from,to) {
  const a=Math.max(0,Math.round(from*sr)), b=Math.min(x.length,Math.round(to*sr));
  let sum=0;
  for(let i=a;i<b;i++) sum+=x[i]**2;
  return Math.sqrt(sum/Math.max(1,b-a));
}

/** BlockRig extra. Rank clear takes by pitch range in semitones, stressed word
 * energy and phrase ending. These are acoustic cues, not a prediction of listener preference. */
export function scorePerformance(x,sr,{line,heard,refPitch,words=[]}) {
  const p=planPerformance(line), frames=pitchFrames(x,sr);
  const hz=frames.slice().sort((a,b)=>a-b);
  const q=u=>hz[Math.floor(u*hz.length)]??0;
  const pitch=q(.5), duration=x.length/sr;
  const judged=judgeTake({text:line.say??line.text??line.narration,heard,pitch,refPitch,mood:p.mood,duration});
  const span=pitch ? 12*Math.log2(q(.9)/q(.1)) : 0;
  const size=Math.max(1,Math.ceil(frames.length/4));
  const mean=a=>a.reduce((sum,v)=>sum+v,0)/size;
  const ending=pitch ? 12*Math.log2(mean(frames.slice(-size))/mean(frames.slice(0,size))) : 0;
  const hot=words[p.stress], rms=energy(x,sr,0,duration);
  const stress=hot ? 20*Math.log10((energy(x,sr,hot.start,hot.end)+1e-6)/(rms+1e-6)) : 0;
  const ok=judged.ok && pitch>0 && rms>.001 && (line.say??line.text??line.narration??"").trim().length>0;
  const rangeFit=1-Math.min(1,Math.abs(span-p.span)/Math.max(4,p.span));
  const fall=p.delivery==="fading";
  let expression=.6*rangeFit+.25*clamp(.5+(fall?-1:1)*stress/12,0,1)
    +.15*(fall?clamp(-ending/5,0,1):clamp(Math.abs(ending)/5,0,1));
  const terminal=terminalPitch(x,sr,words);
  if(line.inflection){
    const fit=terminal==null?0:line.inflection==="level"?clamp(1-Math.abs(terminal)/3,0,1)
      :clamp((line.inflection==="rise"?terminal:-terminal)/3,0,1);
    expression=.52*expression+.48*fit;
  }
  return {...judged,ok,pitch,span,ending,terminal,stress,expression,
    score:ok ? 100*judged.match+expression-.2*judged.off : -1};
}

/** BlockRig extra. Join consecutive fragments of the same performance, up to
 * three shots. A silent cut, change of actor or change of intention ends the run. */
export function dialogueGroups(lines) {
  const groups=[];
  for(const line of lines){
    const last=groups.at(-1), prev=last?.at(-1);
    const text=prev?.text??prev?.narration??"";
    if(!(line.text??line.narration)?.trim()){groups.push([]);continue;}
    const join=prev && (prev.connect ?? /(?:\.\.\.|[,;:—])$/.test(text.trim()));
    if(join && last.length<3 && line.speaker===prev.speaker && prev.location===line.location
        && moodOf(line)===moodOf(prev) && line.delivery===prev.delivery
        && line.intensity===prev.intensity && (!line.breath||line.breath==="none")
        && line.continuity!=="reset" && String(line.locked)!=="true" && String(prev.locked)!=="true"
        && (line.idx==null || line.idx===prev.idx+1)) last.push(line);
    else groups.push([line]);
  }
  return groups.filter(g=>g.length);
}

/** BlockRig extra. Split one continuous reading only at verified quiet gaps.
 * Return null to audition the lines separately if an actor runs words together. */
export function splitDialogue(x,sr,words,counts) {
  if(!counts.length || counts.some(n=>!Number.isInteger(n)||n<1) ||
    counts.reduce((a,b)=>a+b,0)!==words.length) return null;
  const gaps=breaths(x,sr), parts=[];
  let offset=0, start=0;
  for(const n of counts){
    const stop=offset+n;
    let end=x.length;
    if(stop<words.length){
      const left=words[stop-1],right=words[stop];
      const gap=gapAt(gaps,(left.end+right.start)/2,.085);
      if(!gap || gap.from<=left.start || gap.to>=right.end) return null;
      end=Math.round((gap.from+gap.to)*.5*sr);
    }
    if(end<=start) return null;
    const ws=words.slice(offset,stop).map(w=>({...w,start:Math.max(0,w.start-start/sr),
      end:Math.min(end/sr,w.end)-start/sr}));
    if(ws.some(w=>!(w.end>w.start))) return null;
    parts.push({x:x.slice(start,end),words:ws});
    start=end; offset=stop;
  }
  return parts;
}

/** BlockRig extra. Prepend a recorded mono breath at the speech sample rate,
 * a quiet hesitation or a synthetic airy inhale/exhale when no recording exists.
 * Shift the word times together before verifying the processed clip. */
export function cueBreath(x,sr,words,kind,recording){
  if(kind==null || kind==="none")return {x,words};
  if(!["gasp","sigh","hesitate"].includes(kind) || !(sr>0))throw Error("Invalid breath cue");
  const gasp=kind==="gasp", silent=kind==="hesitate";
  const n=silent ? Math.round(.18*sr) : recording?.length??Math.round((gasp ? .15 : .36)*sr);
  const lead=n+(silent?0:Math.round(.045*sr)), y=new Float32Array(lead+x.length);
  if(recording && !silent)y.set(recording);
  else if(!silent){
    let seed=7411, fast=0, slow=0;
    for(let i=0;i<n;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      const noise=seed/2147483648-1, u=i/n;
      const level=Math.sin(Math.PI*u)**.8*(gasp ? .35+u : 1.15-u);
      fast+=(noise-fast)*(1-Math.exp(-2*Math.PI*(gasp?3300:1900)/sr));
      slow+=(noise-slow)*(1-Math.exp(-2*Math.PI*620/sr));
      y[i]=(fast-slow)*level*.127;
    }
  }
  y.set(x,lead);
  // directSpeech and trimToSpeech use milliseconds. Round both sides of a
  // shared boundary together (0.145 + 0.18 can be 0.32499999999999996).
  const shifted=t=>+(t+lead/sr).toFixed(3);
  return {x:y,words:words.map(w=>({...w,start:shifted(w.start),end:shifted(w.end)}))};
}
