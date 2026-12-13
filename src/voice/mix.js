/**
 * BlockRig extra. Return background gain at video time in seconds. The measured lines act like a
 * sidechain, with lookahead and a fixed reduction in dB instead of a level-dependent compressor.
 * https://create.roblox.com/docs/reference/engine/classes/AudioCompressor
 * Merge short gaps so a bed won't surge between sentences. Seeking doesn't depend on the previous sample.
 * @param {{start: number, audioDuration?: number}[]} shots Timeline shots in chronological order.
 * @param {number} [duckDb] Positive reduction in dB, 0 disables ducking.
 */
export function speechGain(shots, duckDb = 0) {
  const attack = 0.08, release = 0.32, low = 10 ** (-duckDb / 20);
  if (!(duckDb > 0)) return () => 1;
  const spans = [];
  for (const { start, audioDuration } of shots) {
    if (!(audioDuration > 0)) continue;
    const end = start + audioDuration, last = spans[spans.length - 1];
    if (last && start - last.end <= attack + release) last.end = Math.max(last.end, end);
    else spans.push({ start, end });
  }
  return (time) => {
    let lo = 0, hi = spans.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (spans[mid].end + release <= time) lo = mid + 1;
      else hi = mid;
    }
    const span = spans[lo];
    if (!span || time <= span.start - attack) return 1;
    const u = Math.max(0, (span.start - time) / attack, (time - span.end) / release);
    return low + (1 - low) * u * u * (3 - 2 * u);
  };
}

// https://create.roblox.com/docs/reference/engine/classes/AudioEmitter#SetDistanceAttenuation
/** BlockRig extra. Equal-power left/right gain from a screen pan (-1..1)
 * and listener distance in studs. A soft distance curve for story Foley,
 * independent of the engine's emitter defaults. */
export function spatialGain(pan=0,distance=0){
  if(!Number.isFinite(pan) || Math.abs(pan)>1 || !Number.isFinite(distance) || distance<0)
    throw new RangeError("Expected a pan in [-1,1] and nonnegative distance");
  const angle=(pan+1)*Math.PI/4, level=1/Math.hypot(1,distance/8);
  return [level*Math.cos(angle),level*Math.sin(angle)];
}

// https://create.roblox.com/docs/reference/engine/classes/AudioFader#Volume
/** BlockRig extra. Duck music and effects under speech and fade into
 * deliberate quiet intervals. Input times are absolute video seconds.
 * The strongest cut wins where the fades overlap. */
export function backgroundGain(shots,duckDb=0,quiet=[]){
  const speech=speechGain(shots,duckDb);
  if(!quiet.length) return speech;
  const windows=quiet.map(({from,to,fade=.08})=>{
    if(![from,to,fade].every(Number.isFinite) || from<0 || to<=from || fade<=0)
      throw new RangeError("Expected a positive fade and increasing quiet interval");
    return {from,to,fade};
  });
  return time=>{
    let gain=speech(time);
    for(const w of windows){
      const x=Math.max(w.from-time,time-w.to,0)/w.fade;
      if(x<1) gain=Math.min(gain,x*x*(3-2*x));
    }
    return gain;
  };
}
