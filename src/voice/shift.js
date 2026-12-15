// BlockRig extra. Offline narration only. These limits are listening prompts,
// calibrated for close-miked speech, not a classifier of synthetic voices.
import {pitchFrames} from "./audio.js";

/** Aim for a brighter narrator without making a second tempo edit. Leave an
 * already high or unmeasurable voice alone. Pitch and speed share one rate. */
export function planVoiceShift(hz,{targetHz=180,maxPitch=1.22}={}){
  if(!Number.isFinite(hz)||hz<0||!Number.isFinite(targetHz)||targetHz<70||targetHz>400||
     !Number.isFinite(maxPitch)||maxPitch<1||maxPitch>1.5)
    throw new RangeError("Expected measured Hz >= 0, targetHz 70–400 and maxPitch 1–1.5");
  const wanted=hz ? Math.max(1,targetHz/hz) : 1;
  const pitch=Math.min(maxPitch,wanted);
  return {pitch,tempo:pitch,expectedHz:hz*pitch,limited:wanted>maxPitch};
}

function measure(x,sr){
  if(!x?.length) throw new RangeError("Expected mono speech samples");
  let peak=0,run=0,clip=0,energy=0,edge=0;
  for(let i=0;i<x.length;i++){
    const v=x[i];
    if(!Number.isFinite(v))throw new RangeError("Non-finite sample");
    peak=Math.max(peak,Math.abs(v));
    run=Math.abs(v)>=.999 ? run+1 : 0;
    clip=Math.max(clip,run);
    energy+=v*v;
    if(i)edge+=(v-x[i-1])**2;
  }
  // Bound YIN cost on long 48 kHz takes. Average adjacent samples before
  // decimation and keep the true sample rate even for 44.1 kHz inputs.
  const stride=Math.max(1,Math.round(sr/16000));
  const mono=new Float32Array(Math.floor(x.length/stride));
  for(let i=0;i<mono.length;i++){
    let v=0;
    for(let j=0;j<stride;j++)v+=x[i*stride+j];
    mono[i]=v/stride;
  }
  const frames=pitchFrames(mono,sr/stride,{maxHz:520}).sort((a,b)=>a-b);
  const hz=p=>frames[Math.floor(p*frames.length)]??0;
  return {pitch:hz(.5),span:frames.length?12*Math.log2(hz(.9)/hz(.1)):0,
    frames:frames.length,seconds:x.length/sr,peak,clipped:peak>1||clip>=3,
    rms:Math.sqrt(energy/x.length),brightness:Math.sqrt(edge/(energy||1))};
}

/** Compare a dry take with the same line after processing, at equal sample
 * rates. Errors reject broken audio. Warnings need a listening comparison. */
export function reviewVoiceShift(source,output,sr,{pitch=1,tempo=pitch}={}){
  if(!Number.isInteger(sr)||sr<8000||sr>192000||![pitch,tempo].every(v=>Number.isFinite(v)&&v>0))
    throw new RangeError("Invalid sample rate, pitch or tempo");
  const before=measure(source,sr),after=measure(output,sr);
  const errors=[],warnings=[];
  if(before.rms<.0001)errors.push("silent-source");
  if(after.rms<.0001)errors.push("silent-output");
  if(after.clipped)errors.push("clipping");
  if(before.clipped)warnings.push("clipped-source");
  if(pitch>1.25)warnings.push("large-shift");
  if(Math.abs(Math.log2(tempo/pitch))>.08)warnings.push("extra-stretch");
  if(Math.abs(after.seconds-before.seconds/tempo)>Math.max(.08,.08*before.seconds/tempo))
    warnings.push("timing-change");
  if(Math.min(before.frames,after.frames)<5)warnings.push("insufficient-voicing");
  else{
    if(Math.abs(12*Math.log2(after.pitch/(pitch*before.pitch)))>1.5)warnings.push("pitch-drift");
    if(before.span>3 && after.span<before.span*.6)warnings.push("lost-inflection");
    if(after.frames>=18 && after.span<1)warnings.push("flat-delivery");
    if(after.frames*tempo<before.frames*.65)warnings.push("lost-voicing");
  }
  // First-difference energy relative to signal energy. Allow the expected
  // spectral lift from resampling and ignore gain-only changes.
  if(after.brightness>Math.max(.04,before.brightness*pitch*1.6))warnings.push("added-edge");
  return {before,after,errors,warnings,ok:errors.length===0};
}
