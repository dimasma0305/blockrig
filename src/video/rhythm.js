import { smooth } from "./motion.js";

// https://create.roblox.com/docs/reference/engine/classes/AnimationTrack#TimePosition
// https://create.roblox.com/docs/reference/engine/classes/KeyframeMarker
// These opt-in paths sample authored times offline. They do not generate marker events.
/**
 * BlockRig extra. Map seconds to continuous walk cycles. Mark the contacts of
 * alternating feet, starting on the left. A monotone cubic passes through
 * exact half-cycles, with no reversal on a long pause or acceleration.
 * Multiply the result by walkCycle().stride(rig) for pose and root travel.
 */
export function footfallTrack(times,{movingStart=false}={}) {
  const keys=Array.from(times);
  if (keys.length<2 || keys.some((t,i)=>!Number.isFinite(t) || (i>0 && t<=keys[i-1])))
    throw new RangeError("Expected at least two increasing footfall times");
  const last=keys.length-1;
  const velocity=keys.map((t,i)=>{
    if (i===0) return movingStart ? .5/(keys[1]-t) : 0;
    if (i===last) return 0;
    // Harmonic mean of adjacent velocities. Never exceeds twice either slope.
    return 1/(keys[i+1]-keys[i-1]);
  });
  function cycles(seconds) {
    if(seconds<=keys[0]) return 0;
    if(seconds>=keys[last]) return last*.5;
    let lo=0, hi=last;
    while(hi-lo>1) {
      const mid=(hi+lo)>>>1;
      if (seconds<keys[mid]) hi=mid;
      else lo=mid;
    }
    const span=keys[hi]-keys[lo], p=(seconds-keys[lo])/span;
    const blend=p*p*(3-2*p);
    return .5*(lo+blend)+span*p*(1-p)*((1-p)*velocity[lo]-p*velocity[hi]);
  }
  // Drive a second actor's response from where the walker actually passes.
  cycles.timeAt = cycle => {
    if (cycle<=0) return keys[0];
    if (cycle>=last*.5) return keys[last];
    const step = Math.floor(cycle*2);
    let a=keys[step], b=keys[step+1];
    if (cycle===step*.5) return a;
    for (let i=0;i<32;i++) {
      const t=(a+b)*.5;
      if (cycles(t)<cycle) a=t;
      else b=t;
    }
    return (a+b)*.5;
  };
  return cycles;
}

/** BlockRig extra. Peak on each selected hit, with rise and fall times in seconds.
 * Pass selected {time, strength} beats from detectBeats or author cues. Overlapping
 * envelopes take the maximum so a flurry of impacts cannot blow out a light. */
export function accentTrack(cues,{attack=.04,release=.26}={}) {
  if (![attack,release].every(v=>Number.isFinite(v) && v>=0))
    throw new RangeError("Expected nonnegative rise and fall times");
  const marks = cues.map(({time,strength=1})=>{
    if (!Number.isFinite(time) || !Number.isFinite(strength) || strength<0 || strength>1)
      throw new RangeError("Expected finite cue times and strengths between zero and one");
    return {time,strength};
  }).sort((a,b)=>a.time-b.time);
  return seconds=>{
    let lo=0, hi=marks.length;
    while (lo<hi) {
      const mid=(lo+hi)>>>1;
      if (marks[mid].time<seconds-release) lo=mid+1;
      else hi=mid;
    }
    let peak=0;
    for (let i=lo;i<marks.length && marks[i].time<=seconds+attack;i++) {
      const {time,strength}=marks[i];
      const d=seconds-time;
      const amount=d===0 ? 1 : smooth(1-Math.abs(d)/(d<0 ? attack : release));
      peak=Math.max(peak,amount*strength);
    }
    return peak;
  };
}

// https://create.roblox.com/docs/reference/engine/classes/KeyframeMarker
/** BlockRig extra. Invert a continuous nondecreasing gait clock (full
 * cycles at a time in seconds) at every half-cycle in [0,duration).
 * A stationary clock is silent. Plateaus use the first contact only. */
export function stepTimes(duration,cyclesAt){
  if(!Number.isFinite(duration) || duration<=0) throw new RangeError("Expected a positive duration");
  const start=cyclesAt(0)*2, end=cyclesAt(duration)*2;
  if(!Number.isFinite(start) || !Number.isFinite(end) || end<start || !Number.isSafeInteger(Math.ceil(end)) ||
      !Number.isSafeInteger(Math.ceil(start))) throw new RangeError("Expected increasing finite cycles");
  if(start===end) return [];
  const times=[];
  for(let step=Math.ceil(start);step<=end;step++){
    let lo=0,hi=duration;
    if(step===start) hi=0;
    for(let j=0;j<40 && hi>lo;j++){
      const mid=(lo+hi)/2, value=cyclesAt(mid)*2;
      if(!Number.isFinite(value)) throw new RangeError("Invalid gait clock");
      if(value<step) lo=mid;
      else hi=mid;
    }
    if(hi<duration) times.push(hi);
  }
  return times;
}
