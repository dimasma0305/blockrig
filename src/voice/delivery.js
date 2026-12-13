// BlockRig extras. Edit mono PCM in seconds without a speaker model or a playback clock.
import { alignWords } from "./takes.js";

const ms=t=>Math.round(t*1000)/1000;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const key=s=>s.toLowerCase().replace(/[^\p{L}\p{N}]/gu,"");

// Prefer a sustained breath over a deeper but short closure within a syllable.
export function breaths(x,sr) {
  let peak=0;
  for(const v of x) peak=Math.max(peak,Math.abs(v));
  const hop=Math.max(1,Math.round(.005*sr)), limit=(.03*peak)**2;
  const gaps=[];
  let start=-1;
  for(let i=0;i<x.length;i+=hop){
    const n=Math.min(hop,x.length-i);
    let s=0;
    for(let j=0;j<n;j++) s+=x[i+j]**2;
    if(s/n<=limit){
      if(start<0) start=i;
    }else if(start>=0){
      if(start>0 && i-start>=.04*sr) gaps.push({from:start/sr,to:i/sr});
      start=-1;
    }
  }
  return gaps;
}

export function gapAt(gaps,t,radius) {
  let best,score=-Infinity;
  for(const gap of gaps){
    const distance=Math.max(0,gap.from-t,t-gap.to);
    const rank=Math.min(.23,gap.to-gap.from)-.65*distance;
    if(distance<=radius && rank>score){best=gap;score=rank;}
  }
  return best;
}

/** BlockRig extra. For whisper-small.en_timestamped in the JS voice pipeline.
 * The first time of a chunk marks its trailing boundary on this model. Match
 * compounds split by the decoder and move onsets past adjacent real breaths.
 * For recognizers returning ordinary word starts use alignWords instead. */
export function whisperWords(text,chunks,x,sr) {
  const duration=x.length/sr, words=text.trim().split(/\s+/).filter(Boolean);
  const gaps=breaths(x,sr), ends=[];
  let i=0;
  for(const w of words){
    let count=1, joined=key(chunks[i]?.text??"");
    while(joined && joined!==key(w) && key(w).startsWith(joined) && i+count<chunks.length)
      joined+=key(chunks[i+count++].text??"");
    i+=count;
    ends.push(chunks[i-1]?.timestamp?.[0]);
  }
  if(i!==chunks.length || ends.some((t,j)=>!Number.isFinite(t)||t<=(ends[j-1]??0)||t>duration+.12)
      || !(ends.at(-1)>.5*duration) || ends.at(-2)>=duration)
    return alignWords(text,[],duration).map(w=>({...w,start:Math.min(w.start,duration),end:Math.min(w.end,duration)}));
  let start=0;
  return words.map((word,j)=>{
    const stop=Math.min(duration,ends[j]);
    const gap=j+1<words.length ? gapAt(gaps,stop,.055) : undefined;
    const snap=gap && gap.from>start && gap.to<ends[j+1];
    const w={word,start:ms(start),end:ms(snap ? gap.from : stop)};
    start=snap ? gap.to : stop;
    return w;
  });
}

// Relocate only exact digital silence. Both times refer to the current take.
// The join at the old position is already at zero, the new one gets short fades.
function moveRest(x,sr,words,{from,to,duration}){
  const sample=Math.round(from*sr),n=Math.round(duration*sr);
  if(![from,to,duration].every(Number.isFinite)||n<1||sample<0||sample>=x.length||x[sample]!==0)
    throw new RangeError("Select an inserted stretch of silence");
  let a=sample,b=sample;
  while(a>0 && x[a-1]===0)a--;
  while(b<x.length && x[b]===0)b++;
  if(b-a<n) throw new RangeError("Requested duration exceeds the available silence");
  const gap=gapAt(breaths(x,sr),to,.02);
  if(!gap || (gap.to*sr>=a && gap.from*sr<=b)) throw new RangeError("Choose a different quiet breath for the pause");
  const at=Math.round((gap.from+gap.to)*.5*sr);
  const fade=Math.round(.006*sr);
  for(let i=0;i<fade;i++){
    x[at-1-i]*=i/fade;
    x[at+i]*=i/fade;
  }
  if(at<a){
    x.copyWithin(at+n,at,a);
    x.fill(0,at,at+n);
  }else{
    x.copyWithin(a,a+n,at);
    x.fill(0,at-n,at);
  }
  const shift=t=>ms(t+(Math.round(t*sr)>=at ? n/sr : 0)-clamp(Math.round(t*sr)-a,0,n)/sr);
  for(const w of words){w.start=shift(w.start);w.end=shift(w.end);}
}

// https://create.roblox.com/docs/reference/engine/classes/AudioFader#Volume
/** BlockRig extra. Use measured word starts, relocate inserted silence and
 * shape word emphasis in dB with a raised-cosine envelope. Returns a copy with
 * the exact original sample count, original pitch and peak at most 0.98. */
export function directSpeech(samples,sr,source,{starts,moves=[],emphasis={}}={}) {
  const x=samples.slice(), duration=ms(x.length/sr);
  if(!(sr>0 && Number.isFinite(sr))||!x.length) throw new RangeError("Expected mono PCM and a positive sample rate");
  if(starts && starts.length!==source.length) throw new RangeError("Word starts must match the take");
  const gaps=breaths(x,sr);
  const words=source.map((w,i)=>{
    const start=starts ? starts[i] : w.start, next=starts?.[i+1]??source[i+1]?.start??duration;
    if(!Number.isFinite(start)||start<0 || !(next>start && next<=duration))
      throw new RangeError("Word starts must increase within the take");
    const gap=gapAt(gaps,next,.012);
    const end=gap && gap.from>start ? Math.min(next,gap.from) : starts || !(w.end>start) ? next : Math.min(w.end,next);
    return {...w,start,end:ms(end)};
  });
  for(const move of moves) moveRest(x,sr,words,move);
  if(words.some((w,i)=>w.end<=w.start || w.end>(words[i+1]?.start??duration)))
    throw new RangeError("Word boundaries must remain distinct after direction");
  const gains=new Map(Object.entries(emphasis).map(([name,db])=>[key(name),db]));
  for(const w of words){
    const db=gains.get(key(w.word));
    if(db===undefined) continue;
    if(!Number.isFinite(db) || Math.abs(db)>12) throw new RangeError("Emphasis must be within 12 dB");
    const lo=Math.round(w.start*sr), hi=Math.min(x.length,Math.round(w.end*sr));
    const ramp=Math.min(.035*sr,(hi-lo)*.33);
    for(let i=lo;i<hi;i++){
      const phase=Math.min(1,(i-lo)/ramp,(hi-1-i)/ramp);
      x[i]*=10**(db*(1-Math.cos(Math.PI*phase))/40);
    }
  }
  let peak=0;
  for(const v of x) peak=Math.max(peak,Math.abs(v));
  const gain=peak>.98 ? .98/peak : 1;
  if(gain<1) for(let i=0;i<x.length;i++) x[i]*=gain;
  return {x,words,gain};
}
