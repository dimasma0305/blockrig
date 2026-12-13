// BlockRig extras. Original mono sources, composed at the soundtrack rate.
// https://create.roblox.com/docs/reference/engine/enums/Material
import {Biquad,rng,SR} from "./music-synth.mjs";

// Heel resonance, sole contact frequency, scuff frequency, decay and grain count.
const surfaces={
  Concrete:[103,1240,3200,.052,7],
  Asphalt:[85,750,2100,.066,21],
  Grass:[60,370,4700,.044,55],
  WoodPlanks:[148,540,1600,.11,3],
  Metal:[211,1420,3800,.14,4],
};

const tau=2*Math.PI;
const samples=t=>Math.round(t*SR);
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));

/** One dry take. A cue's seed controls its colour independently of other cues. */
export function synthCue({sound,seed=1,material="Concrete",wet=0,duration}){
  const r=rng(seed), jitter=()=>.9+.2*r();
  const seconds=duration??({step:.48,key:.127,shield:.47,thunder:1.9,rain:2,room:2,motor:1.8,paper:.3,cloth:.43,shutter:.165,whoop:.82,chime:.58})[sound];
  if(!Number.isFinite(seconds)||seconds<.001 || !Number.isFinite(wet) || wet<0 || wet>1)
    throw new RangeError("Invalid sound, wetness or duration: "+sound);
  const x=new Float32Array(samples(seconds));
  // Exponential sweep settling at f1. Integrate instantaneous frequency.
  function ring(at,f0,f1,g,d,bend=.017,attack=.001){
    const i=samples(at);
    let phase=0;
    for(let k=0;k<samples(7*d)&&k+i<x.length;k++){
      const t=k/SR;
      phase+=tau*(f1+(f0-f1)*Math.exp(-t/bend))/SR;
      x[i+k]+=g*Math.sin(phase)*Math.exp(-t/d)*smooth(t/attack);
    }
  }
  function noise(at,hz,g,d,q=1.1,attack=.001){
    const filter=new Biquad("bandpass",hz,q),i=samples(at);
    for(let k=0;k<samples(d*7)&&i+k<x.length;k++){
      const t=k/SR;
      x[i+k]+=g*filter.run(2*r()-1)*Math.exp(-t/d)*smooth(t/attack);
    }
  }
  switch(sound){
    case "step":{
      if(!Object.hasOwn(surfaces,material)) throw new RangeError("Unknown step material: "+material);
      const [heel,sole,grain,decay,count]=surfaces[material], foot=.042*jitter(),pitch=jitter();
      // A dull heel, a second patch of pressure as the sole rolls flat,
      // then a loose spray of grit. Keep pitch mostly in the surface.
      noise(0,heel*pitch,4.8,decay*.77,.53,.003);
      ring(0,heel*pitch,heel*.81*pitch,.14,decay*.64);
      noise(.003,sole*pitch,.86,decay*.31,.74);
      noise(foot,sole*pitch*.5,1.22,decay*.68,.85,.007);
      noise(foot,grain*pitch,.34,decay*.84,1.3,.009);
      for(let k=0;k<count;k++) noise(.006+r()**2*.13,grain*jitter(),.13+.2*r(),.009*jitter());
      if(material==="WoodPlanks" || material==="Metal") ring(.004,sole*1.1,sole,.22,decay);
      if(wet){
        noise(.009,2400,wet*.62,.075,.75,.016);
        for(let k=0;k<27;k++){
          const f=900+r()*2150;
          ring(.011+r()**2*.15,f,f*1.83,wet*(.02+.07*r()),.009,.007);
        }
      }
      break;
    }
    case "key":{
      const pitch=jitter();
      noise(0,3700*pitch,1,.007,.73,.00035);
      ring(0,1140*pitch,610*pitch,.46,.012,.002,.00025);
      ring(.001,350*pitch,210*pitch,.28,.02,.005);
      noise(.046*jitter(),4900*pitch,.51,.007);
      break;
    }
    case "shield":{
      const f=jitter()*850;
      ring(0,218*jitter(),58*jitter(),.93,.073,.022);
      ring(.001,f*1.4,f,.33,.081,.008);
      ring(.003,f*2.04,f*1.96,.09,.113);
      noise(0,2460,1.3,.031);
      for(let k=0;k<11;k++) noise(r()*.11,5000*jitter(),.23,.004);
      break;
    }
    case "thunder":
      noise(0,1100*jitter(),1.06,.054,.49);
      noise(.07,81,4,.47,.61,.078);
      noise(.009,153,3,.22,.6);
      for(let k=0;k<7;k++) noise(r()*.54,68*jitter(),2,.31,.77,.024);
      break;
    case "cloth":
      // Two brushed folds, offset from the start of the arm movement.
      noise(0,710*jitter(),1,.08,.76,.046);
      noise(.082,1900*jitter(),.39,.063,.55,.032);
      noise(.13,490*jitter(),.62,.062,.81,.036);
      break;
    case "shutter":
      for(const at of [0,.058*jitter()]){
        noise(at,4210*jitter(),.93,.009);
        ring(at,1120*jitter(),490,.34,.012,.004);
      }
      break;
    case "whoop":{
      // A single distant call with a rounded vowel and a falling release.
      const base=322*jitter(), formant=new Biquad("bandpass",880,2.4);
      let phase=0;
      for(let i=0;i<x.length;i++){
        const p=i/x.length;
        phase+=tau*base*(1+.62*smooth(p/.39)-.43*smooth((p-.46)/.54)+.01*Math.sin(p*28))/SR;
        x[i]=formant.run(Math.sin(phase)+.5*Math.sin(2*phase)+.16*Math.sin(3*phase)+.085*(2*r()-1))
          *smooth(p/.17)*smooth((1-p)/.52);
      }
      break;
    }
    case "chime":
      for(const [at,f] of [[0,830],[.127,1108]]){
        ring(at,f,f,.55,.077,.01,.005);
        ring(at,f*2*jitter(),f*2,.08,.052);
      }
      break;
    case "paper":
      for(let k=0;k<18;k++) noise(r()*.17,3200*jitter(),.45,.009);
      noise(.042,940,.56,.043);
      break;
    case "rain":
    case "room":{
      const rain=sound==="rain";
      const low=new Biquad("bandpass",rain?460:109,.8), air=new Biquad("bandpass",rain?3600:1640,.77);
      const phase=r()*tau;
      for(let i=0;i<x.length;i++){
        const v=2*r()-1;
        x[i]=(low.run(v)+air.run(v)*(rain ? .35 : .041))*(.88+.12*Math.sin(phase+i/SR*2.4));
      }
      if(rain) for(let k=0;k<seconds*25;k++){
        const t=r()*seconds;
        noise(t,1300+r()*2100,.19,.018);
        if(k%4===0) ring(t,1480*jitter(),2450*jitter(),.112,.014,.008);
      }
      if(rain){
        const soften=new Biquad("lowpass",3600,.72);
        for(let i=0;i<x.length;i++) x[i]=soften.run(x[i]);
      }
      break;
    }
    case "motor":{
      const body=new Biquad("lowpass",470), tire=new Biquad("bandpass",1500,.57);
      let phase=0;
      for(let i=0;i<x.length;i++){
        const p=i/x.length,v=2*r()-1;
        phase+=tau*(110-27*smooth((p-.35)/.32))/SR;
        x[i]=(.16*Math.sin(phase)+.073*Math.sin(2*phase)+body.run(v)+.13*tire.run(v))*Math.sin(Math.PI*p)**2;
      }
      break;
    }
    default: throw new RangeError("Unknown sound: "+sound);
  }
  let peak=0;
  for(const v of x) peak=Math.max(peak,Math.abs(v));
  const scale=.9/Math.max(1e-6,peak);
  for(let i=0;i<x.length;i++) x[i]*=scale*smooth((x.length-1-i)/samples(.012));
  return x;
}
