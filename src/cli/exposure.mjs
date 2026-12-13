// BlockRig extra. Measure display-referred luma on the decoded picture,
// including captions. These review notes describe the export, not scene EV.
export function exposureSample(pixels) {
  if (!pixels.length) throw new RangeError("Expected an 8-bit grey frame");
  const hist = new Uint32Array(256);
  for (const y of pixels) hist[y]++;
  let low=0, high=0;
  for (let i=0; i<=5; i++) { low+=hist[i]; high+=hist[255-i]; }
  const percentile = p => {
    const rank = Math.ceil(p*pixels.length);
    let count=0;
    for (let i=0;i<256;i++) if ((count+=hist[i])>=rank) return i;
    return 255;
  };
  return {median:percentile(.5),p90:percentile(.9),white:high/pixels.length,black:low/pixels.length};
}

const median = a => a.sort((x,y)=>x-y)[a.length>>1];
const round = x => Math.round(10000*x)/10000;

/** Per-shot summary with advisory warnings for prolonged clipping, poor
 * shadow detail and abrupt sustained changes. Starts are integer frames.
 * A brief lightning flash may saturate, so require a quarter second for
 * clipped highlights and stable levels either side of a brightness step.
 */
export function exposureReport(frames,{fps,starts=[],cutOk=()=>false}) {
  if (!(fps>0 && Number.isFinite(fps))) throw new RangeError("Invalid frame rate");
  const boundaries = [...new Set([0,...starts,frames.length])]
    .filter(i=>Number.isInteger(i) && i>=0 && i<=frames.length).sort((a,b)=>a-b);
  const shots=[], warnings=[];
  const hold=Math.max(2,Math.ceil(fps*.25)), side=Math.max(2,Math.round(fps*.1));
  for (let shot=0;shot<boundaries.length-1;shot++) {
    const start=boundaries[shot], end=boundaries[shot+1];
    const sample=frames.slice(start,end);
    const peak = key => round(sample.reduce((m,f)=>Math.max(m,f[key]),0));
    shots.push({start,frames:end-start,median:median(sample.map(f=>f.median)),
      peakWhite:peak("white"),peakBlack:peak("black")});
    function runs(kind,test) {
      let count=0;
      for (let i=start;i<=end;i++) {
        if (i<end && test(frames[i])) count++;
        else {
          if (count>=hold) warnings.push({kind,frame:i-count,frames:count});
          count=0;
        }
      }
    }
    runs("highlights",f=>f.white>=.1);
    runs("underexposed",f=>f.p90<30 || f.black>.7);
    for(let i=start+side;i+side<=end;i++) {
      const jump=frames[i].median-frames[i-1].median;
      if (Math.abs(jump)<42 || cutOk(i)) continue;
      const settled=frames.slice(i-side,i+side).every((f,j)=>
        Math.abs(f.median-frames[j<side ? i-1 : i].median)<15);
      if (settled) warnings.push({kind:"exposure-step",frame:i,change:jump});
    }
  }
  return {shots,warnings:warnings.sort((a,b)=>a.frame-b.frame)};
}
