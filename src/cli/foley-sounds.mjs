// BlockRig extra. Choose a recording from the surface and play it with
// repeatable variations. No oscillators, noise sources or synthetic fallback.
// https://create.roblox.com/docs/reference/engine/enums/Material
import {SR} from "./music-synth.mjs";
import {SFX} from "./sound-bank.mjs";

const surfaces={Concrete:"step",Asphalt:"asphalt",Grass:"grass",WoodPlanks:"wood",Metal:"metal",Snow:"snow"};

export function cueSources({sound,material="Concrete",wet=0,seed=1,duration}){
  if(!Number.isFinite(wet)||wet<0||wet>1||!Number.isSafeInteger(seed)||
      (duration!=null&&(!Number.isFinite(duration)||duration<.001)))
    throw new RangeError("Invalid wetness, seed or duration for "+sound);
  if(sound!=="step") return [sound];
  if(!Object.hasOwn(surfaces,material))throw new RangeError("Unknown step material: "+material);
  const foot=material==="WoodPlanks" && seed%2===0?"wood2":surfaces[material];
  return wet?[foot,"wet"]:[foot];
}

/** Play recorded transients once. Only ambience loops repeat to fill long events. */
export function sampleCue(bank,cue){
  const [main,splash]=cueSources(cue);
  const channels=bank.get(main), wet=splash && bank.get(splash);
  if(!channels || (splash&&!wet)) throw Error("Missing recording for "+cue.sound);
  const [left,right]=channels;
  const loop=SFX[main]?.loop;
  // Keep music and alarm pitch stable. Offset consecutive performed gestures
  // by a few cents without moving the authored attack sample.
  const seed=cue.seed??1;
  const speed=loop || ["alarm","magic","ding","vibrate"].includes(main) ? 1 :
    1+.032*(((Math.imul(seed,2654435761)>>>0)/2147483648)-1);
  const natural=Math.ceil(Math.max(left.length,wet?.[0].length??0)/speed);
  const count=cue.duration==null ? (loop?2*SR:natural) : Math.round(cue.duration*SR);
  const x=new Float32Array(count);
  const mono=(pair,i)=>i<pair[0].length?(pair[0][i]+pair[1][i])*.5:0;
  for(let j=0;j<count;j++){
    const u=j*speed, i=Math.floor(u), t=u-i;
    const at=loop?i%left.length:i;
    const a=mono(channels,at), b=mono(channels,loop?(at+1)%left.length:at+1);
    const v=a+(b-a)*t;
    x[j]=(wet?v*(1-.36*cue.wet)+mono(wet,i)*cue.wet*.68:v)*Math.min(1,(count-j)/240);
  }
  return x;
}
