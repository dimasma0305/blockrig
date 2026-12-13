// https://create.roblox.com/docs/reference/engine/classes/AudioAnalyzer#RmsLevel
// Roblox exposes signal levels but no offline beat tracker. This BlockRig extra
// fits a single tempo to attacks in caller-supplied mono PCM. It does not pick
// which beat is the first bar, or decide where to start a shot.
const clamp = (value,lo,hi) => Math.max(lo,Math.min(hi,value));

function attacks(samples,rate) {
  const hop=Math.round(rate*.005), dt=hop/rate;
  const low=1-Math.exp(-2*Math.PI*130/rate);
  const mid=1-Math.exp(-2*Math.PI*1700/rate);
  let bass=0, deep=0, body=0, peak=0;
  const frames=[];
  for (let at=0;at<samples.length;at+=hop) {
    let energy=0, sub=0, high=0;
    for (let i=at; i<Math.min(samples.length,at+hop); i++) {
      const v=samples[i];
      if (!Number.isFinite(v)) throw new RangeError("Expected finite PCM");
      bass+=low*(v-bass);
      deep+=low*(bass-deep);
      body+=mid*(v-body);
      energy+=v*v;
      sub+=deep*deep;
      high+=(v-body)**2;
    }
    const rms=[energy,sub,high].map(x=>Math.sqrt(x/hop));
    frames.push(rms);
    peak=Math.max(peak,rms[0]);
  }
  if (peak<1e-7) return [];
  // Compare ~30 ms of RMS either side of the attack. Shorter windows
  // respond to the individual cycles of a sustained bass note.
  const flux=frames.map((_,i)=>{
    let sum=0;
    for (let k=0;k<3;k++) {
      let here=0, prev=0;
      for (let j=0;j<6;j++) {
        here+=(frames[i+j]?.[k]??0)**2;
        prev+=(frames[i-j-1]?.[k]??0)**2;
      }
      here=Math.sqrt(here/6); prev=Math.sqrt(prev/6);
      const rise=Math.max(0,here-prev);
      sum+=(k===1 ? 1.5 : 1)*Math.sqrt(rise/peak)*rise/(here+.025*peak);
    }
    return sum;
  });
  let max=0;
  for (const v of flux) max=Math.max(max,v);
  const hits=[];
  for (let i=0;i<flux.length;i++) {
    const v=flux[i];
    if (v<.14*max || v<.04 || v<=(flux[i-1]??0) || v<(flux[i+1]??0)) continue;
    const prev=hits[hits.length-1];
    if (prev && i*dt-prev.time<.085) {
      if (prev.strength>=v/max) continue;
      hits.pop();
    }
    hits.push({time:i*dt,strength:v/max});
  }
  return hits;
}

/**
 * BlockRig extra. Estimate beats from one steady-tempo section of mono PCM.
 * Times are seconds from sample zero. The grid continues over missing beats.
 * A null attack indicates a gap. Return null without enough rhythmic evidence.
 */
export function detectBeats(samples,rate,{minBpm=76,maxBpm=165}={}) {
  if (![rate,minBpm,maxBpm].every(Number.isFinite) || rate<8000 || minBpm<20 ||
      maxBpm>360 || maxBpm<=minBpm) throw new RangeError("Invalid sample rate or BPM range");
  const hits=attacks(samples,rate);
  if (hits.length<4) return null;
  const duration=samples.length/rate;
  let best=0,period=0,phase=0;
  // Circular voting. Each attack spreads its weight over a small timing
  // tolerance, so the search costs O(tempos * attacks), independent of FPS.
  const step=clamp(1.3/duration,.02,.25);
  for (let tempo=minBpm; tempo<=maxBpm+step/2; tempo+=step) {
    const p=60/Math.min(tempo,maxBpm);
    const n=Math.round(p/.005), scores=new Float64Array(n);
    for (const h of hits) {
      const center=(h.time/p%1)*n;
      const first=Math.round(center);
      for (let j=first-8;j<=first+8;j++){
        const weight=1-((j-center)/9)**2;
        scores[(j+n)%n]+=Math.sqrt(h.strength)*weight*weight;
      }
    }
    for(let i=0;i<n;i++){
      const score=scores[i]*Math.sqrt(p);
      if (score>best) {best=score; period=p; phase=i/n*p;}
    }
  }
  // Refine with weighted least squares on actual attack times.
  for(let iter=0;iter<3;iter++){
    let sw=0,sx=0,sy=0,sxx=0,sxy=0;
    for (const h of hits) {
      const x=Math.round((h.time-phase)/period);
      const error=h.time-(phase+x*period);
      const limit=iter ? .024 : .04;
      if(Math.abs(error)>limit) continue;
      const w=h.strength*(1-(error/limit)**2);
      sw+=w; sx+=x*w; sy+=h.time*w; sxx+=x*x*w; sxy+=x*h.time*w;
    }
    const denom=sw*sxx-sx*sx;
    if (denom<1e-8) return null;
    period=clamp((sw*sxy-sx*sy)/denom,60/maxBpm,60/minBpm);
    phase=(sy-period*sx)/sw;
  }
  phase-=Math.floor((phase+.012)/period)*period;
  if (phase<0) phase=0;
  const beats=[];
  let matched=0, index=0;
  for(let n=0;phase+n*period<duration;n++) {
    const time=phase+n*period;
    while (index<hits.length && hits[index].time<time-.035) index++;
    const hit=hits[index];
    const found=hit && hit.time<=time+.035;
    if(found) matched++;
    beats.push({time,attack:found?hit.time:null,strength:found?hit.strength:0});
  }
  if(matched<4 || matched<beats.length*.4) return null;
  return {bpm:60/period,offset:phase,coverage:matched/beats.length,beats};
}

/** BlockRig extra. Compare two-beat RMS windows to detect changes of musical energy.
 * Offline heuristic inspired by https://create.roblox.com/docs/reference/engine/classes/AudioAnalyzer#RmsLevel */
export function musicStructure(samples,rate,grid=null){
  if(!Number.isFinite(rate)||rate<=0) throw new RangeError("Invalid sample rate");
  const width=Math.max(1,Math.round(rate*(grid?.bpm>0 ? 120/grid.bpm : .5)));
  const parts=[];
  for(let start=0;start<samples.length;start+=width){
    const end=Math.min(start+width,samples.length);
    let sum=0;
    for(let i=start;i<end;i++) sum+=samples[i]*samples[i];
    const rms=Math.sqrt(sum/(end-start));
    const prev=parts.at(-1)?.rms??rms;
    const kind=rms<.001||rms<prev*.62?"break":rms>prev*1.65?"drop":rms>prev*1.1?"build":"sustain";
    const hit=kind==="drop" && grid?.beats.find(b=>b.attack!=null && Math.abs(b.attack-start/rate)<.14);
    parts.push({kind,time:hit?hit.attack:start/rate,rms});
  }
  return parts;
}
